import type { Statement } from "../../infrastructure/database/storage";
import { database as db, mode } from "@lizzo/api/runtime";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { getChatGPTUser } from "../../infrastructure/auth/chatgpt-auth";
import { requireThat } from "@lizzo/domain/errors";
import { workspaceIdentity } from "../team/team.service";
import type { Seat } from "@lizzo/contracts/team/operators";
import {
  digest,
  lifetime,
  derive,
  throttle,
  passwordBytes,
} from "./credentials";

export type Account = {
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

export const isLocal = (request: Request) =>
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

export function reply(data: unknown, r?: Request, token = "") {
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
