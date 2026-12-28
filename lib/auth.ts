import {
  passwordMaxLength,
  validNewPassword,
  passwordHint,
} from "@/lib/password-policy.mjs";
import type { Statement } from "@/lib/storage";
import { database as db, mode, clientAddress, deferMail } from "@/lib/runtime";
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { getChatGPTUser } from "@/app/chatgpt-auth";
import { z } from "zod";
import { BusinessError, requireThat } from "./operations";
import { recoveryMailer, resetMinutes } from "./recovery-mail";
import { uid, title } from "./business";
import { workspaceIdentity, keyFor } from "./team";
import type { Seat } from "./business";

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
  salt: string;
  hash: string;
};
type Profile = {
  operator?: Seat;
  company?: string;
  representation: string;
  key: string;
  name: string;
  email: string;
  isOwner: boolean;
};
const isLocal = (request: Request) =>
  ["local-only", "local-closed"].includes(mode() || "") &&
  ["127.0.0.1", "localhost", "[::1]"].includes(new URL(request.url).hostname);
const cookieName = (r: Request) =>
  isLocal(r) ? "nexo_hml" : "__Host-nexo_hml";

export async function boundary(request: Request) {
  if (mode() === "postgres") return "lizzo-postgres";
  if (isLocal(request)) return "local";
  const identity = await getChatGPTUser();
  requireThat(identity, "Acesse a hospedagem privada antes de entrar.", 401);
  return digest("sites:" + identity.userId);
}
export function sessionDigest(r: Request) {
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
      `SELECT a.id, a.email, a.name, a.representation, EXISTS(SELECT 1 FROM stage_admin WHERE slot>0 AND "user"=a.id) AS owner FROM sessions s JOIN accounts a ON a.id=s.account WHERE s.digest=? AND s.binding=? AND s.expires>? AND a.hash NOT LIKE 'initial:%'`,
    )
    .bind(key, binding, Date.now())
    .first<{
      id: string;
      email: string;
      name: string;
      representation: string;
      owner: number;
    }>();
  return row
    ? {
        representation: row.representation,
        key: row.id,
        email: row.email,
        name: row.name,
        isOwner: !!row.owner,
      }
    : null;
}
export async function requireLogin(r: Request, allowOperator = false) {
  const p = await profile(r);
  requireThat(p, "Entre para acessar seu painel.", 401);
  if (!p.isOwner) {
    const seat = await workspaceIdentity(p.key, sessionDigest(r)!);
    if (seat) {
      requireThat(allowOperator, "Acesso reservado ao titular.", 403);
      return {
        ...p,
        ...seat,
        name: seat.operator.name,
        representation: seat.operator.role,
      } as Profile;
    }
  }
  return p;
}
function reply(data: unknown, r?: Request, token = "") {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  });
  if (r) headers.set("Set-Cookie", sessionCookie(r, token));
  return Response.json(data, { headers });
}
export function sessionCookie(r: Request, token: string) {
  return (
    cookieName(r) +
    "=" +
    token +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    (token ? lifetime : 0) +
    (isLocal(r) ? "" : "; Secure")
  );
}

// Toda credencial usa a mesma sessão Lizzo. A guarda evita criar uma sessão
// depois que a senha ou o vínculo Google mudou durante a autenticação.
export async function issueSession(
  r: Request,
  binding: string,
  id: string,
  writes: Statement[],
  guard: { hash: string } | { google: string } | null,
  email?: string,
) {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  const previous = sessionDigest(r);
  if (previous)
    writes.push(
      db().prepare("DELETE FROM sessions WHERE digest=?").bind(previous),
    );
  writes.push(db().prepare("DELETE FROM sessions WHERE expires<=?").bind(now));
  if (email)
    writes.push(
      db()
        .prepare("DELETE FROM login_limits WHERE resets<=? OR key=?")
        .bind(now, digest("account:" + email)),
    );
  const condition = !guard
    ? ""
    : "hash" in guard
      ? " AND hash=?"
      : " AND google_identity=?";
  const check = !guard ? [] : ["hash" in guard ? guard.hash : guard.google];
  writes.push(
    db()
      .prepare(
        "INSERT INTO sessions(digest,account,binding,expires) SELECT ?,id,?,? FROM accounts WHERE id=? AND hash NOT LIKE 'initial:%' " +
          condition +
          (mode() === "postgres" ? " FOR UPDATE" : ""),
      )
      .bind(digest(token), binding, now + lifetime * 1000, id, ...check),
  );
  const results = await db().batch(writes);
  requireThat(results.at(-1)?.meta.changes, "Entre novamente.", 401);
  return token;
}

export async function verifyOwnPassword(user: Profile, password: string) {
  await throttle("account:" + user.email, 10);
  const account = await db()
    .prepare("SELECT id,salt,hash FROM accounts WHERE id=?")
    .bind(user.key)
    .first<Account>();
  requireThat(
    account &&
      timingSafeEqual(
        derive(password, account.salt),
        passwordBytes(account.hash),
      ),
    "Confira a senha atual do Lizzo.",
    403,
  );
  return account.hash;
}

async function canSetup(r: Request) {
  const allowed = isLocal(r)
    ? mode() === "local-only"
    : mode() === "owner-private";
  return (
    allowed &&
    !(await db().prepare("SELECT 1 FROM stage_admin LIMIT 1").first())
  );
}
export function derive(secret: string, salt: string) {
  return scryptSync(secret, Buffer.from(salt, "hex"), 32, {
    N: 16384,
    r: 8,
    p: 5,
    maxmem: 32 * 1024 * 1024,
  });
}
export async function throttle(
  scope: string,
  limit: number,
  windowMs = 900000,
) {
  const now = Date.now();
  const row = await db()
    .prepare(
      `INSERT INTO login_limits(key,count,resets) VALUES(?,1,?)
 ON CONFLICT(key) DO UPDATE SET count=CASE WHEN login_limits.resets<=? THEN 1 ELSE login_limits.count+1 END, resets=CASE WHEN login_limits.resets<=? THEN excluded.resets ELSE login_limits.resets END RETURNING count`,
    )
    .bind(digest(scope), now + windowMs, now, now)
    .first<{ count: number }>();
  requireThat(
    row && row.count <= limit,
    windowMs === 60000
      ? "Limite de consultas atingido. Tente novamente em um minuto."
      : "Muitas tentativas. Tente novamente em 15 minutos.",
    429,
  );
}
// O prefixo marca a credencial provisória, sem mudar o algoritmo de derivação.
// A conta não pode emitir sessões enquanto o prefixo existir.
function passwordBytes(hash: string) {
  return Buffer.from(hash.replace(/^initial:/, ""), "hex");
}
const resetToken = z.string().regex(/^[a-f0-9]{64}$/);
const resetKey = (token: string) => digest("recovery:" + token);
const invalidLink =
  "Este link é inválido, expirou ou já foi usado. Solicite um novo link.";
const recoveryInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("recover"), email: emailField }).strict(),
  z.object({ action: z.literal("recover-me") }).strict(),
  z.object({ action: z.literal("check-reset"), token: resetToken }).strict(),
  z
    .object({
      action: z.literal("reset"),
      token: resetToken,
      password: z.string().refine(validNewPassword),
      confirmation: z.string().refine(validNewPassword),
    })
    .strict(),
]);

async function recover(r: Request, raw: unknown, binding: string) {
  const data = recoveryInput.parse(raw);
  const source = binding + ":" + clientAddress(r);
  if (data.action === "recover" || data.action === "recover-me") {
    const email =
      data.action === "recover" ? data.email : (await requireLogin(r)).email;
    const send = recoveryMailer();
    await throttle("recovery-source:" + source, 18);
    await throttle("recovery-email:" + email, 3);
    const token = randomBytes(32).toString("hex");
    const key = resetKey(token);
    const change = await db()
      .prepare(
        "UPDATE accounts SET reset_digest=?,reset_expires=? WHERE email=?",
      )
      .bind(key, Date.now() + resetMinutes * 60000, email)
      .run();
    // Mesma resposta para e-mails cadastrados e desconhecidos. A entrega não retarda a resposta.
    if (change.meta.changes)
      deferMail(async () => {
        try {
          await send(email, token);
        } catch {
          console.error("Lizzo · Falha na entrega da recuperação de senha.");
          // Uma falha atrasada não pode invalidar o link de uma solicitação mais recente.
          await db()
            .prepare(
              "UPDATE accounts SET reset_digest=NULL,reset_expires=NULL WHERE reset_digest=?",
            )
            .bind(key)
            .run()
            .catch(() =>
              console.error(
                "Lizzo · Falha ao invalidar recuperação não entregue.",
              ),
            );
        }
      });
    return reply({ accepted: true });
  }
  await throttle("recovery-link:" + source, 40);
  const key = resetKey(data.token);
  const account = await db()
    .prepare(
      "SELECT id,salt,hash FROM accounts WHERE reset_digest=? AND reset_expires>?",
    )
    .bind(key, Date.now())
    .first<Account>();
  requireThat(account, invalidLink, 400);
  if (data.action === "check-reset") return reply({ valid: true });
  requireThat(
    data.password === data.confirmation,
    "A confirmação está diferente da nova senha.",
  );
  requireThat(
    !timingSafeEqual(
      derive(data.password, account.salt),
      passwordBytes(account.hash),
    ),
    "Escolha uma senha diferente da anterior.",
  );
  const salt = randomBytes(16).toString("hex");
  const hash = derive(data.password, salt).toString("hex");
  // A transação só encerra sessões se esta requisição consumiu o link.
  const [changed] = await db().batch([
    db()
      .prepare(
        `UPDATE accounts SET salt=?,hash=?,reset_digest=NULL,reset_expires=NULL
      WHERE id=? AND reset_digest=? AND reset_expires>? AND hash=?`,
      )
      .bind(salt, hash, account.id, key, Date.now(), account.hash),
    db()
      .prepare(
        "DELETE FROM sessions WHERE account=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND hash=?)",
      )
      .bind(account.id, account.id, hash),
  ]);
  requireThat(changed.meta.changes, invalidLink, 400);
  return reply({ signedIn: false }, r);
}

const input = z.object({
  action: z.enum(["setup", "register", "login", "signup", "first-access"]),
  email: emailField,
  password: z.string().min(1).max(passwordMaxLength),
  name: title.optional(),
  next: z.string().max(passwordMaxLength).optional(),
  confirmation: z.string().max(passwordMaxLength).optional(),
  token: z.string().uuid().optional(),
});
const errorText = "E-mail ou senha inválidos.";
// Nunca inclua SQL, URI, identificadores de conta ou mensagens do driver na resposta.
function loginFailure(error: unknown) {
  const code = String((error as { code?: string } | null)?.code ?? "");
  if (["LZ01", "LZ02", "LZ03"].includes(code)) return code;
  if (/CERT|TLS|SSL|ISSUER|LEAF_SIGNATURE|SELF_SIGNED/.test(code))
    return "LZ03";
  if (["28P01", "28000"].includes(code)) return "LZ04";
  if (["42501", "42P01", "3F000", "42703"].includes(code)) return "LZ05";
  if (/^08|^53|^57|^E(CONN|TIME|AI_|NOTFOUND|HOST|NET)/.test(code))
    return "LZ06";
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
        if (!user)
          await db()
            .prepare(
              "SELECT accounts.representation, accounts.reset_digest, accounts.reset_expires FROM accounts, stage_admin, sessions, login_limits LIMIT 0",
            )
            .first();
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
        await db().batch([
          // Invalida o operador sem exigir DELETE na tabela de negócio.
          db()
            .prepare(
              "UPDATE entries SET data='{}' WHERE id=? AND kind='seat-session'",
            )
            .bind(keyFor(previous)),
          db().prepare("DELETE FROM sessions WHERE digest=?").bind(previous),
        ]);
      return reply({ signedIn: false }, r);
    }
    if (raw.action === "password")
      throw new BusinessError(
        "A redefinição de senha exige o link enviado por e-mail.",
        403,
      );
    if (
      ["recover", "recover-me", "check-reset", "reset"].includes(
        String(raw.action),
      )
    )
      return await recover(r, raw, binding);
    const data = input.parse(raw);
    const now = Date.now();
    await throttle("source:" + binding + ":" + clientAddress(r), 60);
    await throttle("account:" + data.email, 10);
    const account = await db()
      .prepare("SELECT id, salt, hash FROM accounts WHERE email=?")
      .bind(data.email)
      .first<Account>();
    let id: string;
    const writes: Statement[] = [];
    let sessionHash = account?.hash;
    if (data.action === "login" || data.action === "first-access") {
      const actual = derive(
        data.password,
        account?.salt || randomBytes(16).toString("hex"),
      );
      requireThat(
        account && timingSafeEqual(actual, passwordBytes(account.hash)),
        errorText,
        401,
      );
      id = account.id;
      const pending = account.hash.startsWith("initial:");
      if (pending && data.action === "login")
        return reply({ signedIn: false, mustChangePassword: true });
      if (data.action === "first-access") {
        requireThat(
          pending,
          "A senha inicial já foi substituída. Entre normalmente.",
          409,
        );
        requireThat(data.next && validNewPassword(data.next), passwordHint);
        requireThat(
          data.next === data.confirmation,
          "As senhas não coincidem.",
        );
        requireThat(
          data.next !== data.password,
          "Escolha uma senha diferente da inicial.",
        );
        const salt = randomBytes(16).toString("hex");
        sessionHash = derive(data.next, salt).toString("hex");
        // A guarda do hash também impede duas ativações concorrentes.
        writes.push(
          db()
            .prepare(
              "UPDATE accounts SET salt=?,hash=?,reset_digest=NULL,reset_expires=NULL WHERE id=? AND hash=?",
            )
            .bind(salt, sessionHash, id, account.hash),
        );
      }
    } else {
      requireThat(data.name, "Informe o nome.");
      requireThat(validNewPassword(data.password), passwordHint);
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
            .prepare(
              `INSERT INTO stage_admin(slot,"user",created) VALUES(1,?,?)`,
            )
            .bind(id, now),
        );
    }
    const token = await issueSession(
      r,
      binding,
      id,
      writes,
      sessionHash ? { hash: sessionHash } : null,
      data.email,
    );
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
