"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { Entry } from "@lizzo/contracts/records/entry";
import { outstanding } from "@lizzo/domain/sales/balance";
import { formatMoney } from "@lizzo/domain/format/money";
import { today, dateLabel } from "@lizzo/domain/format/dates";
import { useUI } from "../../shared/context/workspace";
import { Dialog } from "../../shared/ui/dialog";

export function CreditDesk() {
  const { s, show } = useUI();
  const [query, search] = useState("");
  const [late, onlyLate] = useState(false);
  const day = today();
  const names = new Map(
    s.entries.filter((e) => e.kind === "clients").map((e) => [e.id, e.name]),
  );
  const byClient = new Map<string, Entry[]>();
  for (const sale of s.entries
    .filter((e) => e.kind === "sales" && e.credit && outstanding(e) > 0)
    .sort(
      (a, b) =>
        (a.due ?? "").localeCompare(b.due ?? "") || a.created - b.created,
    )) {
    const key = sale.customer ?? "";
    if (late && (!sale.due || sale.due >= day)) continue;
    if (
      ![names.get(key), sale.name]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
      continue;
    const rows = byClient.get(key) ?? [];
    rows.push(sale);
    byClient.set(key, rows);
  }
  const sum = (rows: Entry[]) => rows.reduce((v, r) => v + outstanding(r), 0);
  return (
    <Dialog title="Fiados em aberto" wide>
      <div className="stack">
        <div className="flex between wrap">
          <b>A receber · {formatMoney(sum([...byClient.values()].flat()))}</b>
          <label className="check">
            <input
              type="checkbox"
              checked={late}
              onChange={(e) => onlyLate(e.target.checked)}
            />
            Somente vencidos
          </label>
        </div>
        <input
          aria-label="Buscar cliente ou venda"
          placeholder="Buscar cliente ou venda"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {!byClient.size && <p>Nenhum fiado encontrado.</p>}
        {[...byClient].map(([id, rows]) => (
          <section className="stack" key={id}>
            <h3>
              {names.get(id) ?? "Cliente não disponível"} ·{" "}
              {formatMoney(sum(rows))}
            </h3>
            <div className="choices">
              {rows.map((e) => (
                <button
                  key={e.id}
                  onClick={() => show({ type: "detail", item: e })}
                >
                  <span>
                    {e.name}
                    <small>
                      {e.due && e.due < day ? "Vencido em " : "Vence em "}
                      {dateLabel(e.due ?? "")} · {formatMoney(outstanding(e))}{" "}
                      em aberto de {formatMoney(e.amount)}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
