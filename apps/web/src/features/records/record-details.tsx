"use client";

import { useCharge } from "../checkout/payment-gate";
import { printThermal } from "../checkout/print-thermal";
import { saleTicket } from "@lizzo/domain/sales/receipts";
import { CheckoutButton } from "../checkout/checkout-button";
import { RegisterPick, registersOf } from "../cash-register/register-picker";
import { useState } from "react";
import { CircleCheck, Tags, ArrowDownUp, Pencil, Archive } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { lineTotal } from "@lizzo/domain/sales/pricing";
import { outstanding } from "@lizzo/domain/sales/balance";
import { methods, statuses } from "@lizzo/contracts/records/options";
import { formatMoney, numeric } from "@lizzo/domain/format/money";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { dateLabel, timestamp } from "@lizzo/domain/format/dates";
import { total } from "@lizzo/domain/finance/summary";
import { useUI } from "../../shared/context/workspace";
import { Dialog } from "../../shared/ui/dialog";
import { stateOf } from "../../shared/ui/entry";
import { CatalogCredit } from "../inventory/product-fields";
import { cents } from "./amount";

export function Details({ item: e }: { item: Entry }) {
  const { charge, prompt } = useCharge();
  const { s, save, show, busy, message } = useUI(),
    c = s.org.config;
  const [confirm, set] = useState(false);
  const get = (id?: string) => s.entries.find((v) => v.id === id)?.name;
  const kind = e.kind;
  const status = stateOf(e);
  const sales = s.entries.filter(
    (r) =>
      r.kind === "sales" &&
      r.status !== "Cancelado" &&
      (r.employee === e.id || r.customer === e.id),
  );
  const custom = c.custom.find((x) => x.key === kind);
  const values: [string, unknown][] = [
    ["Situação", status],
    ["Data", dateLabel(e.date)],
    ["Registrado em", timestamp(e.created)],
    ["Última alteração", e.updatedAt && timestamp(e.updatedAt)],
    ["Operador", e.operator],
    ["Última alteração por", e.updatedBy],
    ["Caixa", e.registerName],
    ["Responsável do caixa", e.cashier],
    ["Documento", e.documentNo],
    ["Categoria", e.category],
    ["Tipo", e.direction],
    ["Vencimento", e.due && dateLabel(e.due)],
    ["Subtotal", e.discount && formatMoney(e.amount + e.discount.amount)],
    [
      "Desconto",
      e.discount && e.discount.label + " · − " + formatMoney(e.discount.amount),
    ],
    ["Valor", e.amount ? formatMoney(e.amount) : ""],
    ["Meio de pagamento", e.method],
    ["Venda a prazo", e.credit ? "Fiado" : ""],
    [
      "Saldo do fiado",
      e.credit && kind === "sales" && e.status !== "Cancelado"
        ? formatMoney(outstanding(e))
        : "",
    ],
    ["Recebido em", e.receivedAt ? timestamp(e.receivedAt) : ""],
    ["Recebido por", e.receivedBy],
    ["Telefone", e.phone],
    ["E-mail", e.email],
    ["Endereço", e.address],
    ["Responsável", e.driver],
    ["SKU", e.sku],
    ["Código de barras", e.gtin],
    ["Marca", e.brand],
    [
      "Quantidade",
      e.quantity != null ? numeric(e.quantity) + " " + (e.unit || "") : "",
    ],
    ["Estoque mínimo", e.min],
    ["Custo", e.cost != null ? formatMoney(e.cost) : ""],
    ["Validade", e.expiry && dateLabel(e.expiry)],
    ["Lote", e.lot],
    [
      "Cliente",
      kind === "sales"
        ? e.buyer || get(e.customer) || "Consumidor final"
        : get(e.customer),
    ],
    ["Fornecedor", get(e.supplier)],
    [
      kind === "sales" ? "Vendedor" : "Profissional",
      kind === "sales"
        ? e.seller || get(e.employee) || e.operator
        : get(e.employee),
    ],
    ["Horário", e.time],
    ["Duração", e.duration ? e.duration + " min" : ""],
    [
      "Comissão",
      e.rate != null ? e.rate + "%" : e.bonus ? formatMoney(e.bonus) : "",
    ],
    ...(custom?.fields || []).map(
      (f) => [f.label, e.custom?.[f.key] || "—"] as [string, string],
    ),
    ["Observações", e.notes],
  ];
  const [registerId, pickRegister] = useState(
    registersOf(s).find((r) => r.id === e.registerId)?.id ??
      registersOf(s)[0]?.id,
  );
  const [received, setReceived] = useState("");
  const [part, setPart] = useState("");
  const balance = outstanding(e);
  const portion = part === "" ? balance : cents(part);
  const receipts = s.entries.filter(
    (r) =>
      r.kind === "finance" &&
      r.sale === e.id &&
      r.status === "Pago" &&
      r.credit,
  );
  const cashRefund = receipts
    .filter((r) => r.method === "Dinheiro")
    .reduce((v, r) => v + r.amount, 0);
  const linkedSale = s.entries.find(
    (row) => row.kind === "sales" && row.id === e.sale,
  );
  const canCollect =
    c.enabled.includes("finance") &&
    (!s.operator || s.operator.rights.includes("settle"));
  function run(op: string, next?: string) {
    const body = {
      registerId,
      entry: {
        kind,
        id: e.id,
        status: next,
        method: op === "settle" && e.credit ? received : undefined,
        amount: op === "settle" && e.credit ? portion : undefined,
      },
    };
    if (op === "settle")
      return charge({
        op,
        body,
        method: e.credit ? received : e.method || "Pix",
        amount: e.credit ? portion : e.amount,
      });
    save(op, body).catch(() => {});
  }
  return (
    <Dialog title={e.name}>
      {prompt}
      {kind === "sales" && e.status === "Pago" && !!saleTicket(c, e) && (
        <button
          className="outline"
          onClick={() => {
            if (!printThermal(saleTicket(c, e)))
              message("Permita abrir a janela de impressão.");
          }}
        >
          Imprimir comprovante
        </button>
      )}
      <div className="details">
        {values
          .filter(([, v]) => v !== undefined && v !== null && v !== "")
          .map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <b>{String(v)}</b>
            </div>
          ))}
      </div>
      {e.catalogSource && e.gtin && (
        <CatalogCredit source={e.catalogSource} gtin={e.gtin} />
      )}
      {e.lines?.map((l, i) => (
        <p className="flex between" key={i}>
          {numeric(l.quantity)} {l.unit} × {l.name}
          <b>{formatMoney(lineTotal(l.quantity, l.price))}</b>
        </p>
      ))}
      {!!sales.length && (
        <>
          {kind === "clients" && (
            <p>
              Fiado em aberto ·{" "}
              <b>
                {formatMoney(
                  sales
                    .filter((r) => r.credit)
                    .reduce((v, r) => v + outstanding(r), 0),
                )}
              </b>
            </p>
          )}
          <h3>Vendas vinculadas · {formatMoney(total(sales))}</h3>
          {kind === "staff" && c.enabled.includes("commission") && (
            <p>
              Comissões ·{" "}
              {formatMoney(sales.reduce((v, r) => v + (r.bonus || 0), 0))}
            </p>
          )}
          <div className="choices">
            {sales.map((r) => (
              <button
                key={r.id}
                onClick={() => show({ type: "detail", item: r })}
              >
                {r.name} · {dateLabel(r.date)} · {formatMoney(r.amount)}
              </button>
            ))}
          </div>
        </>
      )}
      {(kind === "clients" || (kind === "stock" && !!e.quantity)) &&
        e.status !== "Arquivado" && <CheckoutButton item={e} />}
      {kind === "stock" && e.status !== "Arquivado" && (
        <div className="flex wrap">
          {hasFeature(c, "labels") && (
            <button
              className="outline"
              onClick={() => show({ type: "labels", item: e })}
            >
              <Tags />
              Gerar etiquetas
            </button>
          )}
          {hasFeature(c, "variants") && !e.parentId && (
            <button
              className="outline"
              onClick={() => show({ type: "variants", item: e })}
            >
              Grade de produtos
            </button>
          )}
          {hasFeature(c, "receive") && (
            <button
              className="primary"
              onClick={() => show({ type: "receive", item: e })}
            >
              Dar entrada
            </button>
          )}
          {hasFeature(c, "move") && (
            <button
              className="outline"
              onClick={() => show({ type: "form", kind: "moves", item: e })}
            >
              <ArrowDownUp />
              Movimentar estoque
            </button>
          )}
        </div>
      )}
      {receipts.length > 0 && (
        <div className="stack">
          <h3>Recebimentos</h3>
          {receipts.map((r) => (
            <div key={r.id} className="flex between wrap">
              <span>
                {r.receivedAt ? timestamp(r.receivedAt) : dateLabel(r.date)} ·{" "}
                {r.method} {r.registerName && " · " + r.registerName}
              </span>
              <b>{formatMoney(r.amount)}</b>
            </div>
          ))}
        </div>
      )}
      {kind === "finance" && linkedSale && (
        <button
          className="outline"
          onClick={() => show({ type: "detail", item: linkedSale })}
        >
          Abrir venda vinculada
        </button>
      )}
      {e.sale && e.status === "Pendente" && kind === "finance" && (
        <p>
          Para dar baixa, abra a venda correspondente em Vendas e informe o meio
          de recebimento.
        </p>
      )}
      {e.credit &&
        e.status === "Pendente" &&
        kind === "sales" &&
        canCollect && (
          <div className="stack">
            <label>
              Valor recebido (R$)
              <input
                type="number"
                min="0.01"
                max={balance / 100}
                step="0.01"
                value={part}
                onChange={(ev) => setPart(ev.target.value)}
                placeholder={(balance / 100).toFixed(2)}
              />
            </label>
            <small role="status">
              {part === ""
                ? "Em branco, quita o saldo integral."
                : portion > 0 && portion <= balance
                  ? "Saldo após receber · " + formatMoney(balance - portion)
                  : "Informe um valor positivo até o saldo em aberto."}
            </small>
            <label>
              Receber fiado · meio de pagamento
              <select
                value={received}
                onChange={(ev) => setReceived(ev.target.value)}
              >
                <option value="">Escolha como recebeu</option>
                {methods.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
          </div>
        )}
      {(e.method === "Dinheiro" || received === "Dinheiro" || cashRefund > 0) &&
        (kind === "sales" || e.sale) &&
        e.status !== "Cancelado" &&
        c.enabled.includes("finance") &&
        hasFeature(c, "till") && (
          <RegisterPick value={registerId || ""} onChange={pickRegister} info />
        )}
      {(!s.operator ||
        s.operator.rights.includes(
          kind === "finance" ? "financeEdit" : "records",
        )) &&
        statuses[kind] &&
        !(kind === "finance" && e.sale) &&
        !e.credit &&
        (!s.operator ||
          kind !== "finance" ||
          !e.sale ||
          (c.enabled.includes("sales") &&
            s.operator.rights.includes(
              e.status === "Pago" ? "void" : "settle",
            ))) &&
        e.status !== "Cancelado" && (
          <label>
            Alterar situação
            <select
              disabled={busy}
              value={e.status}
              onChange={(ev) => run("status", ev.target.value)}
            >
              {statuses[kind]
                .filter(
                  (st) => !e.sale || st !== "Cancelado" || kind !== "finance",
                )
                .map((st) => (
                  <option key={st}>{st}</option>
                ))}
            </select>
          </label>
        )}
      {kind === "sales" && e.status !== "Cancelado" && (
        <>
          {e.status === "Pendente" &&
            (e.credit
              ? canCollect
              : !s.operator || s.operator.rights.includes("settle")) && (
              <button
                className="primary"
                disabled={
                  busy ||
                  (!!e.credit &&
                    (!received ||
                      portion <= 0 ||
                      portion > balance ||
                      (!!part && !/^\d+(?:\.\d{1,2})?$/.test(part))))
                }
                onClick={() => run("settle")}
              >
                <CircleCheck />
                {(e.credit ? received : e.method) === "Pix"
                  ? "Gerar QR Code"
                  : "Verificar recebimento"}
              </button>
            )}
          {hasFeature(c, "void") && confirm && (
            <p>
              {cashRefund > 0 &&
                "Saída em dinheiro no caixa selecionado: " +
                  formatMoney(cashRefund) +
                  ". "}
              O estorno cancela os registros vinculados e devolve as quantidades
              ao estoque. O reembolso ao cliente é feito pelo meio de pagamento
              usado.
            </p>
          )}
          {hasFeature(c, "void") && (
            <button
              className="outline danger"
              disabled={busy}
              onClick={() => (confirm ? run("void") : set(true))}
            >
              {confirm ? "Confirmar estorno" : "Estornar venda"}
            </button>
          )}
        </>
      )}
      {(!s.operator ||
        s.operator.rights.includes(
          kind === "stock"
            ? "stockEdit"
            : kind === "finance"
              ? "financeEdit"
              : "records",
        )) &&
        kind !== "till" &&
        kind !== "moves" &&
        kind !== "sales" &&
        (!e.sale || kind === "delivery" || kind === "kitchen") && (
          <footer className="actions">
            {(!statuses[kind] || e.status === "Arquivado") && (
              <button
                disabled={busy}
                className="outline"
                onClick={() => run("archive")}
              >
                <Archive />
                {e.status === "Arquivado" ? "Reativar" : "Arquivar"}
              </button>
            )}
            {e.status !== "Arquivado" && e.status !== "Cancelado" && (
              <button
                className="primary"
                onClick={() => show({ type: "form", kind, item: e })}
              >
                <Pencil />
                Editar
              </button>
            )}
          </footer>
        )}
    </Dialog>
  );
}
