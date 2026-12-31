import { passwordMaxLength } from "@lizzo/contracts/auth/password-policy";
import { z } from "zod";
import { profile, sessionDigest } from "../auth/session.service";
import { throttle } from "../auth/credentials";
import { database } from "@lizzo/api/runtime";
import { BusinessError, requireThat } from "@lizzo/domain/errors";
import { keyFor, readTeam, unlock } from "./team.service";

export async function POST(request: Request) {
  try {
    const user = await profile(request);
    requireThat(user && !user.isOwner, "Entre com a conta da empresa.", 401);
    requireThat(
      request.headers.get("x-nexo") === "1" &&
        request.headers.get("content-type")?.startsWith("application/json") &&
        [null, "same-origin", "none"].includes(
          request.headers.get("sec-fetch-site"),
        ) &&
        Number(request.headers.get("content-length") || 0) < 4096,
      "Solicitação inválida.",
      403,
    );
    const body = (await request.json()) as Record<string, unknown>;
    const row = await database()
      .prepare("SELECT company FROM subscriptions WHERE account=?")
      .bind(user.key)
      .first<{ company: string }>();
    requireThat(row, "Assinatura indisponível.", 403);
    const digest = sessionDigest(request)!;
    if (body.action === "lock") {
      await database()
        .prepare(
          "UPDATE entries SET data='{}' WHERE company=? AND kind='seat-session' AND id=?",
        )
        .bind(row.company, keyFor(digest))
        .run();
    } else {
      const input = z
        .object({
          action: z.literal("login"),
          login: z.string().trim().min(1).max(64),
          password: z.string().min(1).max(passwordMaxLength),
        })
        .parse(body);
      await throttle("seat:" + user.key, 30, 60000);
      const team = await readTeam(row.company);
      requireThat(team.owner, "Perfis não ativados.", 403);
      await unlock(
        row.company,
        digest,
        team,
        input.login,
        input.password,
      ).run();
    }
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof BusinessError)
      return Response.json({ error: e.message }, { status: e.status });
    return Response.json(
      { error: "Não foi possível acessar o perfil. Confira os dados." },
      { status: e instanceof z.ZodError ? 400 : 500 },
    );
  }
}
