import { dateInBrazil, inRange, type Range } from "../format/dates";
import { outstanding } from "../sales/balance";
import type { Entry } from "@lizzo/contracts/records/entry";

export type Movement = {
  entry: Entry;
  date: string;
  at: number;
  area: "Financeiro" | "Caixa" | "Estoque";
  direction: "Entrada" | "Saída" | "Conferência";
  status: "Realizado" | "Pendente" | "Cancelado" | "Conferência";
  amount: number;
  detail: string;
  method?: string;
  actor?: string;
  register?: string;
  unit?: string;
};
export function movements(entries: Entry[], range: Range) {
  const sales = new Map(
    entries.filter((e) => e.kind === "sales").map((e) => [e.id, e]),
  );
  const billed = new Set(
    entries.filter((e) => e.kind === "finance" && e.sale).map((e) => e.sale),
  );
  const products = new Map(
    entries.filter((e) => e.kind === "stock").map((e) => [e.id, e]),
  );
  const result: Movement[] = [];
  const add = (row: Movement) => {
    if (inRange(row.date, range)) result.push(row);
  };
  for (const entry of entries) {
    const base = {
      entry,
      date: entry.date,
      at: entry.created,
      amount: entry.amount,
      actor: entry.operator,
      method: entry.method,
      register: entry.registerName,
    };
    const direction = entry.direction === "Saída" ? "Saída" : "Entrada";
    if (entry.kind === "moves") {
      add({
        ...base,
        area: "Estoque",
        direction,
        detail: entry.category,
        status: "Realizado",
        unit: entry.unit ?? products.get(entry.product ?? "")?.unit,
      });
    } else if (entry.kind === "till") {
      const count = entry.category === "Fechamento";
      add({
        ...base,
        area: "Caixa",
        direction: count ? "Conferência" : direction,
        detail: entry.category,
        status: count ? "Conferência" : "Realizado",
      });
    } else if (entry.kind === "sales") {
      // Uma parcela e o lançamento financeiro associado representam o mesmo dinheiro.
      // O histórico da venda preserva também os estornos em períodos posteriores.
      for (const collection of entry.collections ?? []) {
        const refund = collection.amount < 0;
        add({
          ...base,
          area: "Financeiro",
          date: dateInBrazil(collection.at),
          at: collection.at,
          amount: Math.abs(collection.amount),
          direction: refund ? "Saída" : "Entrada",
          status: "Realizado",
          detail: refund
            ? "Estorno"
            : entry.credit
              ? "Recebimento de fiado"
              : "Venda",
          method: collection.method,
          actor: collection.actor,
          register:
            collection.registerId === entry.registerId
              ? entry.registerName
              : undefined,
        });
      }
      if (billed.has(entry.id)) continue;
      if (entry.status === "Pendente")
        add({
          ...base,
          area: "Financeiro",
          direction: "Entrada",
          amount: outstanding(entry),
          detail: "A receber",
          status: "Pendente",
        });
      else if (!entry.collections?.length)
        add({
          ...base,
          area: "Financeiro",
          direction: "Entrada",
          detail: "Venda",
          status: entry.status === "Pago" ? "Realizado" : "Cancelado",
        });
    } else if (entry.kind === "finance") {
      const sale = entry.sale ? sales.get(entry.sale) : undefined;
      if (sale?.collections?.length && entry.status !== "Pendente") continue;
      add({
        ...base,
        area: "Financeiro",
        direction,
        detail: entry.category,
        at: entry.receivedAt ?? entry.created,
        actor: entry.receivedBy ?? entry.operator,
        status:
          entry.status === "Pago"
            ? "Realizado"
            : entry.status === "Pendente"
              ? "Pendente"
              : "Cancelado",
      });
    }
  }
  return result.sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
}

export function movementTotals(rows: Movement[], area: Movement["area"]) {
  let income = 0,
    expense = 0,
    receivable = 0,
    payable = 0;
  for (const row of rows) {
    if (row.area !== area) continue;
    const incoming = row.direction === "Entrada";
    if (row.status === "Realizado") {
      if (incoming) income += row.amount;
      else expense += row.amount;
    } else if (row.status === "Pendente") {
      if (incoming) receivable += row.amount;
      else payable += row.amount;
    }
  }
  return { income, expense, net: income - expense, receivable, payable };
}
