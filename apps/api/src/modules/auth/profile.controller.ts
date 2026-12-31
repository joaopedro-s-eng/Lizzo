import { z } from "zod";
import { requireLogin } from "./session.service";
import { throttle } from "./credentials";
import { database as db } from "@lizzo/api/runtime";
import { title } from "@lizzo/contracts/companies/config";
import { BusinessError, requireThat } from "@lizzo/domain/errors";

const result = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
function failure(error: unknown) {
  if (error instanceof BusinessError)
    return result({ error: error.message }, error.status);
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return result({ error: "Confira os dados do perfil." }, 400);
  return result(
    {
      error:
        "Não foi possível acessar o perfil. Confira a instalação e a conexão.",
    },
    500,
  );
}
const change = z
  .object({
    action: z.literal("save"),
    name: title,
    representation: z.string().trim().max(80),
  })
  .strict();

export async function GET(request: Request) {
  try {
    const user = await requireLogin(request);
    requireThat(
      !new URL(request.url).searchParams.has("view"),
      "Consulta indisponível.",
      403,
    );
    return result({
      name: user.name,
      representation: user.representation,
      email: user.email,
      admin: user.isOwner,
    });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    const user = await requireLogin(request);
    requireThat(
      request.headers.get("x-nexo") === "1" &&
        ["same-origin", "none", null].includes(
          request.headers.get("sec-fetch-site"),
        ),
      "Origem inválida.",
      403,
    );
    requireThat(
      request.headers.get("content-type")?.startsWith("application/json") &&
        Number(request.headers.get("content-length") || 0) < 4096,
      "Solicitação inválida.",
    );
    const data = change.parse(await request.json());
    await throttle("profile:" + user.key, 30);
    const changed = await db()
      .prepare("UPDATE accounts SET name=?,representation=? WHERE id=?")
      .bind(data.name, data.representation, user.key)
      .run();
    requireThat(changed.meta.changes, "Conta indisponível.", 409);
    return result({ saved: true });
  } catch (error) {
    return failure(error);
  }
}
