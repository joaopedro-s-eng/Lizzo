import { z, ZodError } from "zod";
import { BusinessError } from "@lizzo/domain/errors";

export const uuid = z.string().uuid();

export const response = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

export const conflict =
  "Os dados mudaram em outra sessão. Atualize antes de tentar novamente.";

export class NoCompany extends BusinessError {}

export function fail(error: unknown) {
  if (error instanceof NoCompany)
    return response({ error: error.message, code: "NO_COMPANY" }, error.status);
  if (error instanceof BusinessError)
    return response({ error: error.message }, error.status);
  if (error instanceof ZodError)
    return response(
      { error: "Confira os campos obrigatórios e os valores informados." },
      400,
    );
  if (error instanceof Error && /UNIQUE constraint/.test(error.message))
    return response({ error: conflict }, 409);
  console.error(
    "Lizzo service",
    error instanceof Error ? error.name : "failed",
  );
  return response(
    { error: "A operação falhou. Confira a conexão e tente novamente." },
    500,
  );
}
