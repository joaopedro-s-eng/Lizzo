"use client";
import { useState, useEffect } from "react";
import type { Invoice } from "@lizzo/contracts/billing/invoice";
import { formatMoney } from "@lizzo/domain/format/money";
import { timestamp } from "@lizzo/domain/format/dates";
import { parse } from "../../shared/http/client";
type Data = {
  demo: boolean;
  enabled: boolean;
  amount: number;
  created: number;
  list: Invoice[];
};
export function Billing() {
  const [data, set] = useState<Data>(),
    [error, fail] = useState(""),
    [busy, work] = useState(false),
    [note, notify] = useState("");
  useEffect(() => {
    fetch("/api/assinatura", { cache: "no-store" })
      .then((r) => parse<Data>(r))
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  async function act(action: string, month: string) {
    work(true);
    fail("");
    notify("");
    try {
      const next = await parse<Data>(
        await fetch("/api/assinatura", {
          method: "POST",
          headers: { "x-nexo": "1", "Content-Type": "application/json" },
          body: JSON.stringify({ action, month }),
        }),
      );
      set(next);
      if (action === "check")
        notify(
          next.list.find((i) => i.period === month)?.state === "paga"
            ? "Pagamento confirmado."
            : "Pagamento ainda não confirmado pelo Mercado Pago.",
        );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  return (
    <section className="card stack staff-panel">
      <h2>Assinatura e pagamentos</h2>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p>Consultando assinatura…</p>}
      {data && (
        <>
          <div>
            <h3>Plano Essencial · {formatMoney(data.amount)} por mês</h3>
            <small>Desde {timestamp(data.created).slice(0, 10)}</small>
          </div>
          <p>
            {data.demo
              ? "Ambiente de teste. A simulação não cobra nem realiza renovação automática."
              : data.enabled
                ? "Pagamento mensal pelo Mercado Pago. Após pagar, clique em Verificar pagamento."
                : "A cobrança está desativada. Entre em contato com o suporte."}
          </p>
          <h3>Mensalidades</h3>
          {data.list.map((i, index) => (
            <div key={i.period} className="staff-person">
              <div>
                <strong>
                  {i.period.split("-").reverse().join("/")} ·{" "}
                  {formatMoney(i.amount)}
                </strong>
                <small>
                  {i.state === "aberta"
                    ? "Em aberto"
                    : i.state === "simulada"
                      ? "Simulação concluída"
                      : "Paga"}{" "}
                  {i.paidAt && timestamp(i.paidAt)}
                </small>
              </div>
              {i.state === "aberta" &&
                (data.demo ? (
                  <button
                    className="outline"
                    disabled={busy}
                    onClick={() => act("simulate", i.period)}
                  >
                    Simular pagamento
                  </button>
                ) : (
                  data.enabled && (
                    <>
                      {i.url ? (
                        <a
                          className="primary"
                          href={i.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Pagar no Mercado Pago
                        </a>
                      ) : (
                        index === 0 && (
                          <button
                            className="primary"
                            disabled={busy}
                            onClick={() => act("checkout", i.period)}
                          >
                            Gerar pagamento
                          </button>
                        )
                      )}
                      {i.url && (
                        <button
                          className="outline"
                          disabled={busy}
                          onClick={() => act("check", i.period)}
                        >
                          Verificar pagamento
                        </button>
                      )}
                    </>
                  )
                ))}
            </div>
          ))}
          {note && <p role="status">{note}</p>}
        </>
      )}
    </section>
  );
}
