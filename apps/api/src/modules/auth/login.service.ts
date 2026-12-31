import { emailField } from "@lizzo/contracts/auth/email";
import {
  passwordMaxLength,
  validNewPassword,
  passwordHint,
} from "@lizzo/contracts/auth/password-policy";
import type { Statement } from "../../infrastructure/database/storage";
import { database as db, mode, clientAddress } from "@lizzo/api/runtime";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { BusinessError, requireThat } from "@lizzo/domain/errors";
import { uid } from "@lizzo/domain/records/identity";
import { title } from "@lizzo/contracts/companies/config";
import { keyFor } from "../team/team.service";
import { inviteDigest, derive, throttle, passwordBytes } from "./credentials";
import {
  type Account,
  isLocal,
  boundary,
  sessionDigest,
  profile,
  reply,
  issueSession,
} from "./session.service";
import { recover } from "./recovery.service";

async function canSetup(r: Request) {
  const allowed = isLocal(r)
    ? mode() === "local-only"
    : mode() === "owner-private";
  return (
    allowed &&
    !(await db().prepare("SELECT 1 FROM stage_admin LIMIT 1").first())
  );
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
