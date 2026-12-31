import { requireLogin } from "../auth/session.service";
import { throttle } from "../auth/credentials";
import { database, mode, integrationSettings } from "@lizzo/api/runtime";
import { today } from "@lizzo/domain/format/dates";
import { uid } from "@lizzo/domain/records/identity";
import { BusinessError, requireThat } from "@lizzo/domain/errors";
import type { Invoice } from "@lizzo/contracts/billing/invoice";
import { confirmedPayment } from "@lizzo/domain/billing/confirmation";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handle(request: Request) {
  try {
    const user = await requireLogin(request, true);
    if (user.operator) {
      if (
        request.method === "POST" &&
        Number(request.headers.get("content-length") || 0) < 2048
      )
        await request.text();
      return reply({ error: "Acesso exclusivo do titular assinante." }, 403);
    }
    const db = database();
    const sub = await db
      .prepare(
        "SELECT company,amount,created FROM subscriptions WHERE account=?",
      )
      .bind(user.key)
      .first<{ company: string; amount: number; created: number }>();
    requireThat(sub, "Acesso exclusivo do titular assinante.", 403);
    const period = today().slice(0, 7),
      key = "invoice:" + period;
    const settings = integrationSettings(),
      token = settings.MP_ACCESS_TOKEN;
    const demo = Boolean(
      mode()?.startsWith("local") ||
      ["127.0.0.1", "localhost", "[::1]"].includes(
        new URL(request.url).hostname,
      ),
    );
    const enabled =
      !demo && settings.LIZZO_ENABLE_BILLING === "true" && !!token;
    const read = async () => {
      const { results } = await db
        .prepare(
          "SELECT data FROM entries WHERE company=? AND kind='invoice' ORDER BY id DESC LIMIT 24",
        )
        .bind(sub.company)
        .all<{ data: string }>();
      return results.map((r) => JSON.parse(r.data) as Invoice);
    };
    let list = await read();
    const initial: Invoice = {
      period,
      reference: uid(),
      amount: Number(sub.amount),
      created: Date.now(),
      state: "aberta",
    };
    if (request.method === "POST") {
      requireThat(
        request.headers.get("x-nexo") === "1" &&
          [null, "same-origin", "none"].includes(
            request.headers.get("sec-fetch-site"),
          ) &&
          Number(request.headers.get("content-length") || 0) < 2048,
        "Origem inválida.",
        403,
      );
      const { action, month } = (await request.json()) as {
        action: string;
        month?: string;
      };
      requireThat(
        ["simulate", "checkout", "check"].includes(action) &&
          (demo ? action === "simulate" : enabled && action !== "simulate"),
        "Pagamentos indisponíveis neste ambiente.",
        403,
      );
      await throttle("invoice:" + user.key, 15, 60000);
      if (action !== "check") {
        await db
          .prepare(
            "INSERT INTO entries(company,id,kind,data) VALUES(?,?,'invoice',?) ON CONFLICT(company,id) DO NOTHING",
          )
          .bind(sub.company, key, JSON.stringify(initial))
          .run();
        list = await read();
      }
      const invoice = list.find(
        (i) => i.period === (action === "check" ? month : period),
      );
      requireThat(
        invoice && invoice.state === "aberta",
        "Mensalidade indisponível.",
        409,
      );
      const before = JSON.stringify(invoice);
      if (demo) {
        invoice.state = "simulada";
        invoice.paidAt = Date.now();
      } else {
        const headers = {
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
        };
        if (action === "checkout" && !invoice.url) {
          const r = await fetch(
            "https://api.mercadopago.com/checkout/preferences",
            {
              method: "POST",
              headers,
              signal: AbortSignal.timeout(10000),
              body: JSON.stringify({
                external_reference: invoice.reference,
                items: [
                  {
                    id: invoice.reference,
                    title: "Lizzo Essencial · " + period,
                    quantity: 1,
                    currency_id: "BRL",
                    unit_price: invoice.amount / 100,
                  },
                ],
              }),
            },
          );
          requireThat(r.ok, "Não foi possível iniciar o checkout.", 502);
          const url = new URL(
            ((await r.json()) as { init_point: string }).init_point,
          );
          requireThat(
            url.origin === "https://www.mercadopago.com.br" &&
              !url.username &&
              !url.password,
            "Endereço de pagamento inválido.",
            502,
          );
          invoice.url = url.href;
        } else if (action === "check") {
          const r = await fetch(
            "https://api.mercadopago.com/v1/payments/search?external_reference=" +
              encodeURIComponent(invoice.reference),
            { headers, cache: "no-store", signal: AbortSignal.timeout(10000) },
          );
          requireThat(r.ok, "Falha ao consultar o pagamento.", 502);
          const result = (await r.json()) as {
            results: Parameters<typeof confirmedPayment>[0][];
          };
          if (result.results.some((p) => confirmedPayment(p, invoice))) {
            invoice.state = "paga";
            invoice.paidAt = Date.now();
            delete invoice.url;
          }
        }
      }
      await db
        .prepare(
          "UPDATE entries SET data=? WHERE company=? AND id=? AND kind='invoice' AND data=?",
        )
        .bind(
          JSON.stringify(invoice),
          sub.company,
          "invoice:" + invoice.period,
          before,
        )
        .run();
      list = await read();
    }
    if (!list.some((i) => i.period === period)) list.unshift(initial);
    return reply({
      demo,
      enabled,
      amount: Number(sub.amount),
      created: sub.created,
      list: list.map((i) => ({ ...i, url: enabled ? i.url : undefined })),
    });
  } catch (e) {
    return e instanceof BusinessError
      ? reply({ error: e.message }, e.status)
      : reply({ error: "Não foi possível consultar sua assinatura." }, 500);
  }
}
export const GET = handle;
export const POST = handle;
