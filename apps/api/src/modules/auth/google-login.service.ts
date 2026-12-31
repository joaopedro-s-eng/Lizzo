import { passwordMaxLength } from "@lizzo/contracts/auth/password-policy";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import {
  database as db,
  clientAddress,
  mode,
  serverSettings,
} from "@lizzo/api/runtime";
import {
  boundary,
  issueSession,
  profile,
  requireLogin,
  sessionCookie,
  sessionDigest,
  verifyOwnPassword,
} from "./session.service";
import { throttle } from "./credentials";
import {
  beginGoogle,
  finishGoogle,
  googleConfig,
  InvalidIdentity,
  type GoogleConfig,
} from "../../infrastructure/google/google.provider";
import { BusinessError, requireThat } from "@lizzo/domain/errors";
import { uid } from "@lizzo/domain/records/identity";
import type { Statement } from "../../infrastructure/database/storage";

const seconds = 600;
const pages = {
  login: "/entrar",
  subscribe: "/assinar",
  admin: "/administracao",
};
type Destination = keyof typeof pages;
const destination = z.enum(["login", "subscribe", "admin"]);
const password = z.string().min(1).max(passwordMaxLength);
const start = z.discriminatedUnion("action", [
  z.object({ action: z.literal("login"), destination }).strict(),
  z.object({ action: z.literal("link"), password }).strict(),
  z.object({ action: z.literal("unlink"), password }).strict(),
]);
const digest = (raw: string) => createHash("sha256").update(raw).digest("hex");
const linkProof = (request: Request) =>
  digest("link:" + sessionDigest(request));
const cookieName = (config: GoogleConfig) =>
  config.secure ? "__Host-lizzo_google" : "lizzo_google";
const cookie = (config: GoogleConfig, value: string) =>
  cookieName(config) +
  "=" +
  value +
  "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
  (value ? seconds : 0) +
  (config.secure ? "; Secure" : "");
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers });
const unavailable =
  "O acesso pelo Google está indisponível. Use o e-mail e a senha do Lizzo.";
export async function googleStatus(request: Request) {
  // Informar a causa só ao desenvolvedor na homologação local. Nunca enviar valores.
  const url = new URL(request.url);
  const localWorker =
    ["local-only", "local-closed"].includes(mode() ?? "") &&
    ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  const disabled = (reason: string) =>
    json(
      localWorker
        ? { available: false, localIssue: reason }
        : { available: false },
    );
  try {
    const config = googleConfig();
    if (!config) {
      if (!localWorker) return disabled("settings");
      const { origin, supabaseURL, supabaseKey } = serverSettings();
      return disabled(
        origin && supabaseURL && !supabaseKey ? "key" : "settings",
      );
    }
    if (localWorker && url.origin !== config.origin) return disabled("origin");
    const user = await profile(request);
    // Permite que o login original continue funcionando durante o preparo da migração.
    const row = await db()
      .prepare(
        "SELECT google_identity IS NOT NULL AS linked FROM accounts WHERE id=?",
      )
      .bind(user?.key ?? "")
      .first<{ linked: number }>();
    return json({ available: true, linked: !!row?.linked });
  } catch {
    return disabled("database");
  }
}

export async function startGoogle(request: Request) {
  try {
    const config = googleConfig();
    requireThat(config, unavailable, 503);
    requireThat(
      request.headers.get("origin") === config.origin &&
        request.headers.get("x-nexo") === "1" &&
        [null, "same-origin"].includes(request.headers.get("sec-fetch-site")) &&
        request.headers.get("content-type")?.startsWith("application/json") &&
        Number(request.headers.get("content-length") || 0) < 4096,
      "Abra o Lizzo pelo endereço configurado para entrar com o Google.",
      403,
    );
    const input = start.parse(await request.json());
    const binding = await boundary(request);
    await throttle(
      "google-start:" + binding + ":" + clientAddress(request),
      40,
    );
    let linkSession: string | null = null;
    let target: Destination = "login";
    if (input.action === "login") {
      requireThat(
        !(await profile(request)),
        "Saia da conta antes de entrar com outro acesso.",
        409,
      );
      target = input.destination;
    } else {
      const user = await requireLogin(request);
      const hash = await verifyOwnPassword(user, input.password);
      if (input.action === "unlink") {
        const active = sessionDigest(request);
        const now = Date.now();
        const [changed] = await db().batch([
          db()
            .prepare(
              "UPDATE accounts SET google_identity=NULL WHERE id=? AND hash=? AND google_identity IS NOT NULL AND EXISTS (SELECT 1 FROM sessions WHERE account=? AND digest=? AND binding=? AND expires>?)",
            )
            .bind(user.key, hash, user.key, active, binding, now),
          db()
            .prepare(
              "DELETE FROM sessions WHERE account=? AND digest<>? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND hash=? AND google_identity IS NULL) AND EXISTS (SELECT 1 FROM sessions WHERE account=? AND digest=? AND binding=? AND expires>?)",
            )
            .bind(
              user.key,
              active,
              user.key,
              hash,
              user.key,
              active,
              binding,
              now,
            ),
          db()
            .prepare("DELETE FROM oauth_requests WHERE link_session=?")
            .bind(linkProof(request)),
        ]);
        requireThat(
          changed.meta.changes,
          "Confira a conta vinculada e entre novamente.",
          409,
        );
        const response = json({ linked: false });
        response.headers.set("Set-Cookie", cookie(config, ""));
        return response;
      }
      linkSession = linkProof(request);
      target = user.isOwner ? "admin" : "login";
      const existing = await db()
        .prepare(
          "SELECT 1 FROM accounts WHERE id=? AND google_identity IS NOT NULL",
        )
        .bind(user.key)
        .first();
      requireThat(!existing, "Esta conta já está vinculada ao Google.", 409);
    }
    const flow = await beginGoogle(config);
    const now = Date.now();
    await db().batch([
      db()
        .prepare(
          "DELETE FROM oauth_requests WHERE expires<=? OR (link_session IS NOT NULL AND link_session=?)",
        )
        .bind(now, linkSession),
      db()
        .prepare(
          "INSERT INTO oauth_requests(digest,binding,destination,link_session,expires) VALUES(?,?,?,?,?)",
        )
        .bind(
          digest(flow.state),
          binding,
          target,
          linkSession,
          now + seconds * 1000,
        ),
    ]);
    const response = json({ url: flow.url });
    response.headers.set("Set-Cookie", cookie(config, flow.state));
    return response;
  } catch (error) {
    if (error instanceof BusinessError)
      return json({ error: error.message }, error.status);
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      return json({ error: "Confira os dados de acesso." }, 400);
    return json({ error: unavailable }, 503);
  }
}

type Attempt = { destination: Destination; link_session: string | null };
export async function completeGoogle(request: Request) {
  const config = googleConfig();
  let target: Destination = "login";
  function redirect(status: string, session?: string) {
    const h = new Headers(headers);
    h.set(
      "Location",
      (config?.origin ?? "") + pages[target] + "?google=" + status,
    );
    if (config) h.append("Set-Cookie", cookie(config, ""));
    if (session) h.append("Set-Cookie", sessionCookie(request, session));
    return new Response(null, { status: 303, headers: h });
  }
  try {
    if (!config) return redirect("indisponivel");
    const prefix = cookieName(config) + "=";
    const state = (request.headers.get("cookie") ?? "")
      .split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(prefix))
      ?.slice(prefix.length);
    if (!state || !/^[A-Za-z0-9_-]{32,3200}$/.test(state))
      return redirect("expirado");
    const binding = await boundary(request);
    const attempt = await db()
      .prepare(
        "DELETE FROM oauth_requests WHERE digest=? AND binding=? AND expires>? RETURNING destination,link_session",
      )
      .bind(digest(state), binding, Date.now())
      .first<Attempt>();
    if (!attempt || !destination.safeParse(attempt.destination).success)
      return redirect("expirado");
    target = attempt.destination;
    const params = new URL(request.url).searchParams;
    if (params.has("error") || params.has("error_code"))
      return redirect("cancelado");
    const codes = params.getAll("code");
    if (codes.length !== 1 || !/^[A-Za-z0-9._~-]{8,1024}$/.test(codes[0]))
      return redirect("expirado");
    const current = await profile(request);
    if (
      attempt.link_session
        ? !current || linkProof(request) !== attempt.link_session
        : !!current
    )
      return redirect("sessao");
    const google = await finishGoogle(config, state, codes[0]);
    if (attempt.link_session && current) {
      if (current.email !== google.email) return redirect("diferente");
      const changed = await db()
        .prepare(
          "UPDATE accounts SET google_identity=? WHERE id=? AND email=? AND google_identity IS NULL AND EXISTS (SELECT 1 FROM sessions WHERE account=? AND digest=? AND binding=? AND expires>?)",
        )
        .bind(
          google.identity,
          current.key,
          google.email,
          current.key,
          sessionDigest(request),
          binding,
          Date.now(),
        )
        .run();
      return redirect(changed.meta.changes ? "vinculado" : "sessao");
    }
    const linked = await db()
      .prepare("SELECT id,email FROM accounts WHERE google_identity=?")
      .bind(google.identity)
      .first<{ id: string; email: string }>();
    if (linked && linked.email !== google.email) return redirect("diferente");
    const writes: Statement[] = [];
    const id = linked?.id ?? uid();
    if (!linked) {
      // Encontrar o mesmo e-mail nunca concede acesso. A confirmação ocorre em Meu perfil.
      const existing = await db()
        .prepare("SELECT 1 FROM accounts WHERE email=?")
        .bind(google.email)
        .first();
      if (existing || target === "admin") return redirect("vincular");
      // Conta comum sem senha conhecida. A recuperação por e-mail permite definir a primeira senha.
      writes.push(
        db()
          .prepare(
            "INSERT INTO accounts(id,name,email,salt,hash,created,google_identity) VALUES(?,?,?,?,?,?,?)",
          )
          .bind(
            id,
            google.name,
            google.email,
            randomBytes(16).toString("hex"),
            randomBytes(32).toString("hex"),
            Date.now(),
            google.identity,
          ),
      );
    }
    const token = await issueSession(request, binding, id, writes, {
      google: google.identity,
    });
    return redirect("ok", token);
  } catch (error) {
    if (error instanceof InvalidIdentity) return redirect("identidade");
    if (error instanceof Error && /UNIQUE constraint/.test(error.message))
      return redirect("vincular");
    return redirect("falha");
  }
}
