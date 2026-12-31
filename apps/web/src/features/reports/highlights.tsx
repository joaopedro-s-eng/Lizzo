"use client";

import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { timestamp, dateLabel } from "@lizzo/domain/format/dates";
import { formatMoney } from "@lizzo/domain/format/money";
import { label } from "@lizzo/domain/companies/modules";
import { useUI } from "../../shared/context/workspace";
import { EntryIcon, Badge, stateOf } from "../../shared/ui/entry";
import { PeriodPicker } from "../../shared/ui/period-picker";
import { NoData } from "../../shared/ui/fields";

export function Recent({ items, kind }: { items: Entry[]; kind: string }) {
  const { show, go, s } = useUI();
  const monetary = ["finance", "sales"].includes(kind);
  return (
    <section className="card recent">
      <div className="flex between section-pad">
        <h2>
          {kind === "finance"
            ? "Últimas movimentações"
            : label(s.org.config, kind) + " recentes"}
        </h2>
        <button className="text-link" onClick={() => go(kind)}>
          Ver tudo <ChevronRight />
        </button>
      </div>
      {items.length ? (
        <div className="table-wrap">
          <table className="record-table">
            <thead>
              <tr>
                <th>Descrição</th>
                <th>Categoria</th>
                <th>Data</th>
                <th>Status</th>
                {monetary && <th className="right">Valor</th>}
              </tr>
            </thead>
            <tbody>
              {items.slice(0, 6).map((row) => (
                <tr
                  key={row.id}
                  onClick={() => show({ type: "detail", item: row })}
                >
                  <td>
                    <button className="record-title">
                      <EntryIcon e={row} />
                      {row.name}
                    </button>
                  </td>
                  <td data-field="Categoria">{row.category || "—"}</td>
                  <td data-field="Data">
                    {monetary ? timestamp(row.created) : dateLabel(row.date)}
                  </td>
                  <td className="record-status">
                    <Badge status={stateOf(row)} />
                  </td>
                  {monetary && (
                    <td
                      className={
                        "right amount record-value " +
                        (row.direction === "Saída" ? "negative" : "positive")
                      }
                    >
                      {row.direction === "Saída" ? "− " : "+ "}
                      {formatMoney(row.amount)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <NoData text="Os próximos registros aparecerão aqui." />
      )}
    </section>
  );
}

export function Highlights() {
  const { s, go, show } = useUI();
  const low = s.entries
    .filter(
      (e) =>
        e.kind === "stock" && e.status !== "Arquivado" && e.quantity! <= e.min!,
    )
    .sort((a, b) => a.quantity! - b.quantity!);
  return (
    <section className="card low">
      <div className="flex between">
        <h2>Estoque baixo</h2>
        <button className="text-link" onClick={() => go("stock")}>
          Ver tudo <ChevronRight />
        </button>
      </div>
      {low.length ? (
        low.slice(0, 5).map((e) => (
          <button
            key={e.id}
            className="warn-item flex"
            onClick={() => show({ type: "detail", item: e })}
          >
            <EntryIcon e={e} />
            <span>
              <b>{e.name}</b>
              <small>
                Mínimo de {e.min} {e.unit}
              </small>
            </span>
            <strong>
              {e.quantity} {e.unit}
            </strong>
          </button>
        ))
      ) : (
        <NoData title="Estoque em dia" />
      )}
    </section>
  );
}

export function DashboardHeader({
  report,
  children,
}: {
  report: boolean;
  children?: ReactNode;
}) {
  const { s } = useUI();
  const c = s.org.config;
  return (
    <div className="page-title">
      <div>
        <h1>{label(c, report ? "reports" : "home")}</h1>
        <p>
          {report
            ? "Resultados e registros do período."
            : c.name + " · " + c.sector}
        </p>
      </div>
      <div className="flex toolbar">
        <PeriodPicker />
        {children}
      </div>
    </div>
  );
}
