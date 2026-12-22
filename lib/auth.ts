import type { Statement } from "@/lib/storage";
import { database as db, mode, clientAddress } from "@/lib/runtime";
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { z } from "zod";
import { BusinessError, requireThat } from "./operations";
import { uid, title } from "./business";

const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export const emailField = z
  .string()
  .trim()
  .max(254)
  .email()
  .transform((v) => v.toLowerCase());
export const inviteDigest = (token: string) => digest("invite:" + token);
const lifetime = 8 * 60 * 60;
type Account = {
  id: string;
  name: string;
  email: string;
  salt: string;
  hash: string;
};
type Profile = { key: string; name: string; email: string; isOwner: boolean };
const isLocal = (request: Request) =>
  ["local-only", "local-closed"].includes(mode() || "") &&
  ["127.0.0.1", "localhost", "[::1]"].includes(new URL(request.url).hostname);
const cookieName = (r: Request) =>
  isLocal(r) ? "nexo_hml" : "__Host-nexo_hml";

async function boundary(request: Request) {
  if (mode() === "postgres") return "lizzo-postgres";
  if (isLocal(request)) return "local";
  const identity = await getChatGPTUser();
  requireThat(identity, "Acesse a hospedagem privada antes de entrar.", 401);
  return digest("sites:" + identity.userId);
}
function sessionDigest(r: Request) {
  const prefix = cookieName(r) + "=";
  const raw = (r.headers.get("cookie") || "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(prefix))
    ?.slice(prefix.length);
  return raw && /^[a-f0-9]{64}$/.test(raw) ? digest(raw) : null;
}
export async function profile(r: Request): Promise<Profile | null> {
  const key = sessionDigest(r);
  if (!key) return null;
  const binding = await boundary(r);
  const row = await db()
    .prepare(
      `SELECT a.id, a.email, a.name, EXISTS(SELECT 1 FROM stage_admin WHERE slot=1 AND "user"=a.id) AS owner FROM sessions s JOIN accounts a ON a.id=s.account WHERE s.digest=? AND s.binding=? AND s.expires>?`,
    )
    .bind(key, binding, Date.now())
    .first<{ id: string; email: string; name: string; owner: number }>();
  return row
    ? { key: row.id, email: row.email, name: row.name, isOwner: !!row.owner }
    : null;
}
export async function requireLogin(r: Request) {
  const p = await profile(r);
  requireThat(p, "Entre para acessar seu painel.", 401);
  return p;
}
function reply(data: unknown, r?: Request, token = "") {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  });
  if (r)
    headers.set(
      "Set-Cookie",
      cookieName(r) +
        "=" +
        token +
        "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
        (token ? lifetime : 0) +
        (isLocal(r) ? "" : "; Secure"),
    );
  return Response.json(data, { headers });
}
async function canSetup(r: Request) {
  const allowed = isLocal(r)
    ? mode() === "local-only"
    : mode() === "owner-private";
  return (
    allowed &&
    !(await db().prepare("SELECT 1 FROM stage_admin WHERE slot=1").first())
  );
}
function derive(secret: string, salt: string) {
  return scryptSync(secret, Buffer.from(salt, "hex"), 32, {
    N: 16384,
    r: 8,
    p: 5,
    maxmem: 32 * 1024 * 1024,
  });
}
export async function throttle(scope: string, limit: number) {
  const now = Date.now();
  const row = await db()
    .prepare(
      `INSERT INTO login_limits(key,count,resets) VALUES(?,1,?)
 ON CONFLICT(key) DO UPDATE SET count=CASE WHEN login_limits.resets<=? THEN 1 ELSE login_limits.count+1 END, resets=CASE WHEN login_limits.resets<=? THEN excluded.resets ELSE login_limits.resets END RETURNING count`,
    )
    .bind(digest(scope), now + 900000, now, now)
    .first<{ count: number }>();
  requireThat(
    row && row.count <= limit,
    "Muitas tentativas. Tente novamente em 15 minutos.",
    429,
  );
}
const input = z.object({
  action: z.enum(["setup", "register", "login", "signup"]),
  email: emailField,
  password: z.string().min(1).max(128),
  name: title.optional(),
  token: z.string().uuid().optional(),
});
const errorText = "E-mail ou senha inválidos.";
// Nunca inclua SQL, URI, identificadores de conta ou mensagens do driver na resposta.
function loginFailure(error: unknown) {
  const code = String((error as { code?: string } | null)?.code ?? "");
  if (["LZ01", "LZ02", "LZ03"].includes(code)) return code;
  if (/CERT|TLS|SSL|ISSUER|LEAF_SIGNATURE|SELF_SIGNED/.test(code)) return "LZ03";
  if (["28P01", "28000"].includes(code)) return "LZ04";
  if (["42501", "42P01", "3F000", "42703"].includes(code)) return "LZ05";
  if (/^08|^53|^57|^E(CONN|TIME|AI_|NOTFOUND|HOST|NET)/.test(code)) return "LZ06";
  return "LZ07";
}

export async function authenticate(r: Request) {
  try {
    const binding = await boundary(r);
    if (r.method === "GET") {
      const user = await profile(r);
      if (mode() === "postgres") {
        // A página pública deve detectar uma conexão quebrada antes do envio da senha.
        // LIMIT 0 valida os nomes das tabelas e a permissão de leitura sem ler contas.
        if (!user) await db().prepare(
          "SELECT 1 FROM accounts, stage_admin, sessions, login_limits LIMIT 0",
        ).first();
        return reply({ signedIn: !!user, setup: false, ready: true });
      }
      return reply({ signedIn: !!user, setup: !user && (await canSetup(r)) });
    }
    requireThat(
      r.headers.get("x-nexo") === "1" &&
        ["same-origin", "none", null].includes(r.headers.get("sec-fetch-site")),
      "Solicitação não permitida.",
      403,
    );
    requireThat(
      r.headers.get("content-type")?.startsWith("application/json") &&
        Number(r.headers.get("content-length") || 0) < 8192,
      "Requisição inválida.",
    );
    const raw = (await r.json()) as Record<string, unknown>;
    const previous = sessionDigest(r);
    if (raw.action === "logout") {
      if (previous)
        await db()
          .prepare("DELETE FROM sessions WHERE digest=?")
          .bind(previous)
          .run();
      return reply({ signedIn: false }, r);
    }
    const data = input.parse(raw);
    const now = Date.now();
    await throttle(
      "source:" +
        binding +
        ":" +
        clientAddress(r),
      60,
    );
    await throttle("account:" + data.email, 10);
    const account = await db()
      .prepare("SELECT * FROM accounts WHERE email=?")
      .bind(data.email)
      .first<Account>();
    let id: string;
    const writes: Statement[] = [];
    if (data.action === "login") {
      const actual = derive(
        data.password,
        account?.salt || randomBytes(16).toString("hex"),
      );
      requireThat(
        account && timingSafeEqual(actual, Buffer.from(account.hash, "hex")),
        errorText,
        401,
      );
      id = account.id;
    } else {
      requireThat(
        data.password.length >= 12 && data.name,
        "Informe o nome e uma senha de 12 a 128 caracteres.",
      );
      if (data.action === "setup") {
        requireThat(
          await canSetup(r),
          "A conta titular já foi definida ou o cadastro está fechado.",
          403,
        );
      } else if (data.action === "register") {
        requireThat(
          data.token &&
            (await db()
              .prepare(
                `SELECT 1 FROM access WHERE token=? AND email=? AND expires>? AND "user" IS NULL`,
              )
              .bind(inviteDigest(data.token), data.email, now)
              .first()),
          "O convite não corresponde a este e-mail ou expirou.",
          403,
        );
      }
      requireThat(
        !account,
        "Cadastro indisponível. Se já tem uma conta, use Entrar.",
        409,
      );
      id = uid();
      const salt = randomBytes(16).toString("hex");
      const hash = derive(data.password, salt).toString("hex");
      writes.push(
        db()
          .prepare(
            "INSERT INTO accounts(id,name,email,salt,hash,created) VALUES(?,?,?,?,?,?)",
          )
          .bind(id, data.name, data.email, salt, hash, now),
      );
      if (data.action === "setup")
        writes.push(
          db()
            .prepare(`INSERT INTO stage_admin(slot,"user",created) VALUES(1,?,?)`)
            .bind(id, now),
        );
    }
    const token = randomBytes(32).toString("hex");
    if (previous)
      writes.push(
        db().prepare("DELETE FROM sessions WHERE digest=?").bind(previous),
      );
    writes.push(
      db().prepare("DELETE FROM sessions WHERE expires<=?").bind(now),
      db()
        .prepare("DELETE FROM login_limits WHERE resets<=? OR key=?")
        .bind(now, digest("account:" + data.email)),
      db()
        .prepare(
          "INSERT INTO sessions(digest,account,binding,expires) VALUES(?,?,?,?)",
        )
        .bind(digest(token), id, binding, now + lifetime * 1000),
    );
    await db().batch(writes);
    return reply({ signedIn: true }, r, token);
  } catch (e) {
    if (e instanceof BusinessError) return authError(e.message, e.status);
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return authError("Confira o e-mail, a senha e os demais campos.", 400);
    if (e instanceof Error && /UNIQUE constraint/.test(e.message))
      return authError("Cadastro já realizado. Entre com a sua conta.", 409);
    if (mode() === "postgres") {
      const reference = loginFailure(e);
      console.error("Lizzo: falha no serviço de login", reference);
      return authError(
        "O serviço de login está indisponível. Referência " + reference + ".",
        503,
      );
    }
    console.error(
      "Falha interna na autenticação",
      e instanceof Error ? e.name : "unknown",
    );
    return authError(
      "Não foi possível acessar sua conta. Tente novamente.",
      500,
    );
  }
}
function authError(error: string, status: number) {
  return Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
