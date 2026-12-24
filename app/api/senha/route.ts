import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import { database } from "@/lib/runtime";
import {
  requireLogin,
  derive,
  verifyOwnPassword,
  sessionCookie,
  throttle,
} from "@/lib/auth";
import { secret, readTeam } from "@/lib/team";
import { BusinessError, requireThat } from "@/lib/operations";
const response = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: Request) {
  try {
    requireThat(
      req.headers.get("x-nexo") === "1" &&
        [null, "same-origin", "none"].includes(
          req.headers.get("sec-fetch-site"),
        ) &&
        req.headers.get("content-type")?.startsWith("application/json") &&
        Number(req.headers.get("content-length") || 0) < 4096,
      "Solicitação inválida.",
      403,
    );
    const user = await requireLogin(req, true);
    const input = z
      .object({
        target: z.enum(["account", "owner", "seat"]),
        current: z.string().min(1).max(128),
        password: z.string().min(6).max(128),
        confirm: z.string().max(128),
        operatorId: z.string().optional(),
      })
      .parse(await req.json());
    requireThat(
      input.operatorId === user.operator?.id &&
        !!user.operator === (input.target === "seat"),
      "Perfil não autorizado.",
      403,
    );
    requireThat(
      input.password === input.confirm && input.password !== input.current,
      "Confirme uma nova senha diferente da atual.",
    );
    const db = database();
    if (input.target === "account") {
      const old = await verifyOwnPassword(user, input.current);
      const next = secret(input.password);
      const [changed] = await db.batch([
        db
          .prepare(
            "UPDATE accounts SET salt=?,hash=?,reset_digest=NULL,reset_expires=NULL WHERE id=? AND hash=?",
          )
          .bind(next.salt, next.hash, user.key, old),
        db
          .prepare(
            "DELETE FROM entries WHERE kind='seat-session' AND id IN (SELECT 'seat:' || digest FROM sessions WHERE account=?) AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND hash=?)",
          )
          .bind(user.key, user.key, next.hash),
        db
          .prepare(
            "DELETE FROM sessions WHERE account=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND hash=?)",
          )
          .bind(user.key, user.key, next.hash),
      ]);
      requireThat(changed.meta.changes, "A senha mudou em outra sessão.", 409);
      return Response.json(
        { ok: true },
        {
          headers: {
            "Cache-Control": "no-store",
            "Set-Cookie": sessionCookie(req, ""),
          },
        },
      );
    }
    await throttle("seat-password:" + user.key, 10);
    const row = await db
      .prepare("SELECT company FROM subscriptions WHERE account=?")
      .bind(user.key)
      .first<{ company: string }>();
    requireThat(row && !user.isOwner, "Empresa não encontrada.", 403);
    const team = await readTeam(row.company),
      old = JSON.stringify(team);
    const target = user.operator
      ? team.people.find((p) => p.id === user.operator?.id && p.active)
      : team.owner;
    requireThat(
      target &&
        timingSafeEqual(
          derive(input.current, target.salt),
          Buffer.from(target.hash, "hex"),
        ),
      "Confira a senha atual do perfil.",
      403,
    );
    if (!user.operator) {
      const account = await db
        .prepare("SELECT salt,hash FROM accounts WHERE id=?")
        .bind(user.key)
        .first<{ salt: string; hash: string }>();
      requireThat(
        account &&
          derive(input.password, account.salt).toString("hex") !== account.hash,
        "Use uma senha de gestão diferente da senha da empresa.",
      );
    }
    Object.assign(target, secret(input.password));
    const changed = await db
      .prepare(
        "UPDATE entries SET data=? WHERE kind='team-private' AND company=? AND id='team' AND data=?",
      )
      .bind(JSON.stringify(team), row.company, old)
      .run();
    requireThat(
      changed.meta.changes,
      "A equipe mudou. Atualize a página.",
      409,
    );
    return response({ ok: true });
  } catch (e) {
    return e instanceof BusinessError
      ? response({ error: e.message }, e.status)
      : response(
          { error: "Confira os campos e use de 6 a 128 caracteres." },
          e instanceof z.ZodError ? 400 : 500,
        );
  }
}
