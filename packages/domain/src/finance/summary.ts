import type { Entry } from "@lizzo/contracts/records/entry";
import { inRange, type Range } from "../format/dates";

export function cash(rows: Entry[], range: Range) {
  const active = rows.filter(
    (e) => inRange(e.date, range) && e.status !== "Cancelado",
  );
  const sales = active.filter((e) => e.kind === "sales"),
    invoices = active.filter((e) => e.kind === "finance");
  const paid = invoices.filter((e) => e.status === "Pago");
  const income = total(paid.filter((e) => e.direction === "Entrada")),
    expense = total(paid.filter((e) => e.direction === "Saída"));
  return {
    income,
    expense,
    balance: income - expense,
    count: sales.length,
    sales: total(sales),
    pendingIn: total(
      invoices.filter(
        (e) => e.status === "Pendente" && e.direction === "Entrada",
      ),
    ),
    pendingOut: total(
      invoices.filter(
        (e) => e.status === "Pendente" && e.direction === "Saída",
      ),
    ),
  };
}

export const total = (rows: Entry[]) =>
  rows.reduce((sum, e) => sum + e.amount, 0);
