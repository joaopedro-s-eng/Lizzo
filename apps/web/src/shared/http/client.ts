import { uid } from "@lizzo/domain/records/identity";
import type { Body } from "../context/workspace";

export async function parse<T>(response: Response) {
  // O proxy pode responder com texto ou HTML durante uma indisponibilidade.
  const data = (await response.json().catch(() => null)) as
    (T & { error?: string }) | null;
  if (data === null)
    throw Error(
      "Não foi possível confirmar a resposta do servidor. Atualize a tela e confira os dados antes de tentar novamente.",
    );
  if (!response.ok) throw Error(data.error || "Tente novamente.");
  return data;
}

export async function post<T>(body: Body) {
  return parse<T>(
    await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-nexo": "1" },
      body: JSON.stringify({ request: uid(), ...body }),
    }),
  );
}
