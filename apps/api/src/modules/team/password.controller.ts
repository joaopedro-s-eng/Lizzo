import {
  passwordMaxLength,
  validNewPassword,
  passwordHint,
} from "@lizzo/contracts/auth/password-policy";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import { database } from "@lizzo/api/runtime";
import { requireLogin } from "../auth/session.service";
import { derive, throttle } from "../auth/credentials";
import { secret, readTeam } from "./team.service";
import { BusinessError, requireThat } from "@lizzo/domain/errors";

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
        current: z.string().min(1).max(passwordMaxLength),
        password: z.string().refine(validNewPassword),
        confirm: z.string().max(passwordMaxLength),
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
    requireThat(
      input.target !== "account",
      "A redefinição da conta usa o link enviado por e-mail.",
      403,
    );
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
          { error: "Confira os campos. " + passwordHint },
          e instanceof z.ZodError ? 400 : 500,
        );
  }
}
