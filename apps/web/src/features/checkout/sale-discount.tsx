"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { TicketPercent } from "lucide-react";
import type { ItemLine } from "@lizzo/contracts/records/entry";
import { canDiscount } from "@lizzo/domain/companies/permissions";
import { formatMoney } from "@lizzo/domain/format/money";
import { today } from "@lizzo/domain/format/dates";
import { asCents } from "@lizzo/domain/sales/cart";
import { activeOn, quoteSale } from "@lizzo/domain/sales/pricing";
import {
  adjustmentSchema,
  type Adjustment,
} from "@lizzo/contracts/sales/pricing";
import { Dialog } from "../../shared/ui/dialog";
import { useUI } from "../../shared/context/workspace";
import "./sale-discount.css";

const labels = {
  promotion: "Promoção cadastrada",
  percent: "Desconto percentual",
  fixed: "Desconto em reais",
  total: "Ajustar total da compra",
  unit: "Ajustar preço de um produto",
};
type Cart = { lines: ItemLine[]; cpf: boolean };
type EditorProps = Cart & {
  current?: Adjustment;
  apply: (next?: Adjustment) => void;
  close: () => void;
};

function Editor({ lines, cpf, current, apply, close }: EditorProps) {
  const { s } = useUI();
  const day = today();
  const promotions = (s.org.config.promotions ?? []).filter((p) =>
    activeOn(p, day),
  );
  const products = lines.filter((l) => l.product);
  const [type, changeType] = useState<Adjustment["type"]>(
    current?.type ?? (promotions.length ? "promotion" : "percent"),
  );
  const [id, select] = useState(
    current?.type === "promotion" ? current.id : "",
  );
  const [product, pick] = useState(
    current?.type === "unit" ? current.product : products[0]?.product,
  );
  const [value, enter] = useState(
    current && current.type !== "promotion"
      ? String(current.value / 100).replace(".", ",")
      : "",
  );
  const [reason, explain] = useState(
    current && current.type !== "promotion" ? current.reason : "",
  );
  const parsed = adjustmentSchema.safeParse(
    type === "promotion"
      ? { type, id, cpfConfirmed: cpf }
      : {
          type,
          reason,
          value: asCents(value),
          ...(type === "unit" ? { product } : {}),
        },
  );
  const preview = quoteSale(lines, parsed.data, promotions, day);
  const warning = parsed.success
    ? preview.error
    : type === "promotion"
      ? "Selecione uma promoção."
      : "Informe um valor positivo, com até duas casas decimais, e um motivo. O percentual deve ser menor que 100%.";
  return (
    <Dialog title="Desconto da venda" onClose={close}>
      <label>
        Aplicar
        <select
          value={type}
          onChange={(e) => {
            changeType(e.target.value as Adjustment["type"]);
            enter("");
          }}
        >
          {Object.entries(labels).map(([k, name]) => (
            <option
              value={k}
              key={k}
              disabled={
                (k === "promotion" && !promotions.length) ||
                (k === "unit" && !products.length)
              }
            >
              {name}
            </option>
          ))}
        </select>
      </label>
      {type === "promotion" ? (
        <label>
          Promoção
          <select value={id} onChange={(e) => select(e.target.value)}>
            <option value="">Escolha a promoção</option>
            {promotions.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name} ·{" "}
                {p.type === "percent"
                  ? p.value / 100 + "%"
                  : formatMoney(p.value)}
                {p.cpf ? " · CPF" : ""}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          {type === "unit" && (
            <label>
              Produto
              <select value={product} onChange={(e) => pick(e.target.value)}>
                {products.map((p) => (
                  <option key={p.product} value={p.product}>
                    {p.name} · {formatMoney(p.price)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            {
              {
                percent: "Desconto (%)",
                fixed: "Desconto (R$)",
                unit: "Novo preço unitário (R$)",
                total: "Novo total (R$)",
              }[type]
            }
            <input
              inputMode="decimal"
              value={value}
              onChange={(e) => enter(e.target.value)}
              placeholder="0,00"
            />
          </label>
          <label>
            Motivo do ajuste
            <input
              value={reason}
              maxLength={80}
              placeholder="Ex. oferta de balcão"
              onChange={(e) => explain(e.target.value)}
            />
          </label>
        </>
      )}
      <div className="price-preview" aria-live="polite">
        <span>
          Subtotal <b>{formatMoney(preview.subtotal)}</b>
        </span>
        <span>
          Desconto <b>− {formatMoney(preview.discount?.amount ?? 0)}</b>
        </span>
        <span>
          Total a cobrar <b>{formatMoney(preview.total)}</b>
        </span>
      </div>
      {warning && <small role="status">{warning}</small>}
      <footer className="actions">
        {current && (
          <button type="button" className="outline" onClick={() => apply()}>
            Remover desconto
          </button>
        )}
        <button
          type="button"
          className="primary"
          disabled={!!warning}
          onClick={() => apply(parsed.data)}
        >
          Aplicar desconto
        </button>
      </footer>
    </Dialog>
  );
}

export function useSalePricing(lines: ItemLine[], cpf = false) {
  const { s } = useUI();
  const [adjustment, set] = useState<Adjustment>();
  const [editing, open] = useState(false);
  // Apenas a confirmação do operador acompanha a regra. O CPF fica no navegador.
  const selection =
    adjustment?.type === "promotion"
      ? { ...adjustment, cpfConfirmed: cpf }
      : adjustment;
  const quote = quoteSale(lines, selection, s.org.config.promotions, today());
  const fields = selection
    ? { adjustment: selection, amount: quote.total }
    : {};
  const control =
    canDiscount(s.org, s.operator) && (lines.length > 0 || adjustment) ? (
      <div className="discount-bar">
        <button type="button" className="text-link" onClick={() => open(true)}>
          <TicketPercent />
          {adjustment ? "Editar desconto" : "Aplicar desconto"}
        </button>
        {quote.discount && (
          <span>
            {quote.discount.label} · − {formatMoney(quote.discount.amount)}
          </span>
        )}
        {editing &&
          createPortal(
            <div onKeyDown={(e) => e.stopPropagation()}>
              <Editor
                lines={lines}
                cpf={cpf}
                current={selection}
                close={() => open(false)}
                apply={(next) => {
                  set(next);
                  open(false);
                }}
              />
            </div>,
            document.body,
          )}
      </div>
    ) : null;
  return { quote, fields, control };
}
