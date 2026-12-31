import { CircleCheck, ArrowRight, Printer } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { formatMoney } from "@lizzo/domain/format/money";
import { saleTicket } from "@lizzo/domain/sales/receipts";
import { useUI } from "../../shared/context/workspace";
import { printThermal } from "./print-thermal";
type Props = {
  receipt: Entry;
  mask: string;
  restart: () => void;
  warn: (message: string) => void;
};
export function ReceiptStep({ receipt, mask, restart, warn }: Props) {
  const {
    s: {
      org: { config: c },
    },
  } = useUI();
  return (
    <section className="fd-form fd-done">
      <div className="fd-intro">
        <CircleCheck />
        <h2>
          {receipt.status === "Pago" ? "Venda finalizada" : "Fiado em aberto"}
        </h2>
        <p>
          {receipt.name} · {receipt.method}
        </p>
      </div>
      <strong>{formatMoney(receipt.amount)}</strong>
      {receipt.cashReceived !== undefined && (
        <p>
          Troco <b>{formatMoney(receipt.cashReceived - receipt.amount)}</b>
        </p>
      )}
      {receipt.status !== "Pago" && receipt.due && (
        <p>Vencimento em {receipt.due.split("-").reverse().join("/")}</p>
      )}
      {mask && <small>CPF {mask}</small>}
      <button className="primary" data-initial onClick={restart}>
        Nova compra <ArrowRight />
      </button>
      {receipt.status === "Pago" ? (
        <>
          {" "}
          <button
            className="outline"
            onClick={() => {
              if (!printThermal(saleTicket(c, receipt, mask)))
                warn("Permita a abertura da janela para imprimir.");
            }}
          >
            <Printer />
            Imprimir comprovante
          </button>
          <small>Documento não fiscal</small>
        </>
      ) : (
        <small>
          O comprovante ficará disponível em Vendas após a quitação integral.
        </small>
      )}
    </section>
  );
}
