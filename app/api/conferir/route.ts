import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import { database } from "@/lib/runtime";
import { readTeam } from "@/lib/team";
import { derive, requireLogin, throttle, verifyOwnPassword } from "@/lib/auth";
import { requireThat, BusinessError } from "@/lib/operations";
export async function POST(req: Request) {
  try {
    requireThat(
      req.headers.get("x-nexo") === "1" &&
        ["same-origin", "none", null].includes(
          req.headers.get("sec-fetch-site"),
        ) &&
        Number(req.headers.get("content-length") || 0) < 4096,
      "Origem inválida.",
      403,
    );
    const user = await requireLogin(req, true);
    const v = z
      .object({
        code: z.string().max(32),
        email: z.string().trim().email().toLowerCase(),
        password: z.string().min(1).max(128),
      })
      .parse(await req.json());
    await throttle("verify:" + user.key, 8, 300000);
    const bad = "Dados não conferem. Verifique a conta, o e-mail e a senha.";
    if (v.code === "account") {
      requireThat(
        !user.operator && user.email.toLowerCase() === v.email,
        bad,
        403,
      );
      await verifyOwnPassword(user, v.password);
    } else {
      const row = await database()
        .prepare("SELECT company FROM subscriptions WHERE account=?")
        .bind(user.key)
        .first<{ company: string }>();
      requireThat(
        row && (!user.operator || user.operator.code === v.code),
        bad,
        403,
      );
      const team = await readTeam(row.company),
        person = team.people.find((p) => p.active && p.code === v.code);
      const target = v.code === "1" ? team.owner : person;
      const email = v.code === "1" ? user.email : person?.email;
      const actual = derive(v.password, target?.salt || "00".repeat(16));
      requireThat(
        target &&
          email?.toLowerCase() === v.email &&
          timingSafeEqual(actual, Buffer.from(target.hash, "hex")),
        bad,
        403,
      );
    }
    return Response.json(
      { valid: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof BusinessError && e.status === 429
            ? e.message
            : "Não foi possível confirmar os dados.",
      },
      { status: e instanceof BusinessError ? e.status : 400 },
    );
  }
}
