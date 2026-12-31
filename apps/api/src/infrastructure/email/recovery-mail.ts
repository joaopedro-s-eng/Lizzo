import { z } from "zod";
import { serverSettings } from "@lizzo/api/runtime";
import { BusinessError } from "@lizzo/domain/errors";

export const resetMinutes = 15;
const missing = () =>
  new BusinessError(
    "O envio de e-mails de recuperação ainda não está configurado neste ambiente.",
    503,
  );

// A origem do link é uma configuração do servidor. Nunca usar Host, Origin ou redirect do pedido.
export function recoveryMailer() {
  const { origin, from, apiKey, local, testPort } = serverSettings();
  if (
    !origin ||
    !from ||
    !apiKey ||
    !z.string().email().safeParse(from).success
  )
    throw missing();
  let base: URL;
  try {
    base = new URL(origin);
  } catch {
    throw missing();
  }
  const loopback = ["localhost", "127.0.0.1"].includes(base.hostname);
  if (
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== "/" ||
    (loopback
      ? !local || base.protocol !== "http:"
      : base.protocol !== "https:")
  )
    throw missing();

  // O receptor dos testes só existe em loopback, com chave sintética e banco local.
  let endpoint = "https://api.resend.com/emails";
  if (testPort || apiKey.startsWith("test-only-")) {
    if (
      !local ||
      !loopback ||
      !testPort ||
      !/^\d{1,5}$/.test(testPort) ||
      !apiKey.startsWith("test-only-") ||
      !from.endsWith("@example.test")
    )
      throw missing();
    endpoint = "http://127.0.0.1:" + testPort + "/emails";
  }

  return async (to: string, token: string) => {
    if (testPort && !to.endsWith("@example.test")) throw missing();
    // O fragmento não é enviado pelo navegador em GET, nem aparece no log da rota.
    const link = new URL("/redefinir-senha", base);
    link.hash = "token=" + token;
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Lizzo <" + from + ">",
        to: [to],
        subject: "Redefina sua senha do Lizzo",
        text: [
          "Recebemos um pedido para redefinir sua senha do Lizzo.",
          "Abra o link abaixo para escolher uma nova senha.",
          link.href,
          "O link vale por " +
            resetMinutes +
            " minutos, pode ser usado uma vez e substitui os anteriores.",
          "Se você não fez esse pedido, ignore a mensagem. Não compartilhe este link com ninguém.",
        ].join("\n\n"),
      }),
    });
    if (!response.ok) throw new Error("Falha de entrega " + response.status);
  };
}
