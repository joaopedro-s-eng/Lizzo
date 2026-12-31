"use client";
import { useMemo, useState } from "react";
import { Download, ChevronLeft, ChevronRight } from "lucide-react";
import { dateLabel, timestamp } from "@lizzo/domain/format/dates";
import { formatMoney, numeric } from "@lizzo/domain/format/money";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { downloadCsv } from "./download-csv";
import { decimal } from "@lizzo/domain/reports/csv";
import {
  movements,
  movementTotals,
  type Movement,
} from "@lizzo/domain/reports/movements";
import { useUI } from "../../shared/context/workspace";
import "./movement-report.css";

const pageSize = 20;
const amountLabel = (row: Movement) =>
  (row.direction === "Saída" ? "− " : "") + formatMoney(row.amount);
const quantityLabel = ({ entry, unit }: Movement) =>
  entry.quantity == null ? "" : numeric(entry.quantity) + " " + (unit ?? "");

function exportMovements(rows: Movement[], name: string) {
  downloadCsv(
    [
      [
        "Data",
        "Registro (Brasília)",
        "Área",
        "Descrição",
        "Detalhe",
        "Sentido",
        "Situação",
        "Valor (R$)",
        "Quantidade",
        "Unidade",
        "Pagamento",
        "Operador",
        "Caixa",
        "Documento",
        "Observação",
        "Vínculo",
      ],
      ...rows.map((r) => [
        dateLabel(r.date),
        timestamp(r.at),
        r.area,
        r.entry.name,
        r.detail,
        r.direction,
        r.status,
        decimal(r.amount),
        String(r.entry.quantity ?? "").replace(".", ","),
        r.unit ?? "",
        r.method ?? "",
        r.actor ?? "",
        r.register ?? "",
        r.entry.documentNo ?? "",
        r.entry.notes ?? "",
        r.entry.sale ?? r.entry.id,
      ]),
    ],
    name,
  );
}

export function MovementReport() {
  const { s, range, show } = useUI();
  const events = useMemo(() => movements(s.entries, range), [s.entries, range]);
  const [area, selectArea] = useState("");
  const [flow, selectFlow] = useState("");
  const [status, selectStatus] = useState("");
  const [text, search] = useState("");
  const [page, go] = useState(0);
  const query = text.trim().toLowerCase();
  const rows = events.filter(
    (r) =>
      (!area || r.area === area) &&
      (!flow || r.direction === flow) &&
      (!status || r.status === status) &&
      (!query ||
        [
          r.entry.name,
          r.detail,
          r.method,
          r.actor,
          r.register,
          r.entry.documentNo,
          r.entry.notes,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query)),
  );
  const count = Math.ceil(rows.length / pageSize);
  const current = Math.max(0, Math.min(page, count - 1));
  const start = current * pageSize;
  const areas = (["Financeiro", "Caixa", "Estoque"] as const).filter((a) =>
    events.some((r) => r.area === a),
  );
  return (
    <section className="card pos-panel pos-stack movement-report">
      <div className="flex between wrap">
        <h2>Movimentação da empresa</h2>
        {hasFeature(s.org.config, "exports") && (
          <button
            className="primary"
            disabled={!rows.length}
            onClick={() =>
              exportMovements(
                rows,
                "movimentacoes-" + range.from + "-" + range.to,
              )
            }
          >
            <Download />
            Exportar CSV
          </button>
        )}
      </div>
      <p>
        Os totais seguem os filtros. Uma venda em dinheiro aparece no financeiro
        e no caixa físico. Confira cada área separadamente.
      </p>
      <div className="movement-filters" onChange={() => go(0)}>
        <label>
          Pesquisar
          <input
            type="search"
            placeholder="Descrição, operador ou documento"
            value={text}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          Área
          <select value={area} onChange={(e) => selectArea(e.target.value)}>
            <option value="">Todas</option>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          Movimento
          <select value={flow} onChange={(e) => selectFlow(e.target.value)}>
            <option value="">Todos</option>
            <option>Entrada</option>
            <option>Saída</option>
            <option>Conferência</option>
          </select>
        </label>
        <label>
          Situação
          <select value={status} onChange={(e) => selectStatus(e.target.value)}>
            <option value="">Todas</option>
            {["Realizado", "Pendente", "Cancelado", "Conferência"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="movement-summaries">
        {areas
          .filter((a) => !area || a === area)
          .map((a) => {
            const t = movementTotals(rows, a);
            return (
              <section key={a}>
                <h3>
                  {a}
                  {a === "Estoque" ? " · a custo" : ""}
                </h3>
                <div>
                  Entradas{" "}
                  <strong className="positive">{formatMoney(t.income)}</strong>
                </div>
                <div>
                  Saídas{" "}
                  <strong className="negative">{formatMoney(t.expense)}</strong>
                </div>
                <div>
                  Variação <strong>{formatMoney(t.net)}</strong>
                </div>
                {a === "Financeiro" && (
                  <>
                    <div>
                      A receber <strong>{formatMoney(t.receivable)}</strong>
                    </div>
                    <div>
                      A pagar <strong>{formatMoney(t.payable)}</strong>
                    </div>
                  </>
                )}
                {a === "Caixa" && (
                  <small>
                    Inclui o fundo de abertura. Fechamentos servem para
                    conferência.
                  </small>
                )}
                {a === "Estoque" && (
                  <small>
                    Inclui saldos iniciais, vendas, ajustes e estornos pelo
                    custo registrado.
                  </small>
                )}
              </section>
            );
          })}
      </div>
      <div className="flex between wrap">
        <b>{rows.length} movimentações</b>
        {count > 1 && (
          <div className="flex">
            <button
              aria-label="Página anterior"
              className="outline icon"
              disabled={!current}
              onClick={() => go(current - 1)}
            >
              <ChevronLeft />
            </button>
            {current + 1} de {count}
            <button
              aria-label="Próxima página"
              className="outline icon"
              disabled={current + 1 >= count}
              onClick={() => go(current + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      {rows.length ? (
        <div className="movement-list">
          {rows.slice(start, start + pageSize).map((r, i) => (
            <button
              key={r.entry.id + "-" + i}
              type="button"
              onClick={() => show({ type: "detail", item: r.entry })}
            >
              <span>
                <strong>{r.entry.name}</strong>
                <small>
                  {[
                    dateLabel(r.date),
                    r.area,
                    r.detail,
                    r.method,
                    r.actor,
                    r.register,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
              <span>
                <b>
                  {[quantityLabel(r), amountLabel(r)]
                    .filter(Boolean)
                    .join(" · ")}
                </b>
                <small>
                  {r.direction}
                  {r.direction === "Conferência" ? "" : " · " + r.status}
                </small>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p role="status">
          Nenhuma movimentação encontrada para este período e estes filtros.
        </p>
      )}
    </section>
  );
}
