import { hasFeature } from "../companies/modules";
import { emptyRecord } from "../records/entry";
import { requireThat } from "../errors";
import type { Transaction } from "../operations/transaction";

export function postCashMovements(tx: Transaction, creditCashDelta: number) {
  const { prior, changes, put, till, config, operator, register, rows, op } =
    tx;
  if (op === "void" && prior?.collections) {
    const sale = changes.get(prior.id);
    if (sale)
      sale.collections = [
        ...prior.collections,
        ...prior.collections
          .filter((p) => p.amount > 0)
          .map((p) => ({
            ...p,
            amount: -p.amount,
            at: Date.now(),
            actor: operator || "",
            registerId: register.id,
            shiftId: till.open?.id,
          })),
      ];
  }
  // Lançamentos de caixa são imutáveis. Estornos geram o movimento inverso.
  if (
    (rows.some((e) => e.kind === "till") ||
      register.id !== "main" ||
      !!register.cashier) &&
    hasFeature(config, "till") &&
    config.enabled.includes("finance")
  ) {
    for (const sale of changes.values()) {
      if (sale.kind !== "sales") continue;
      const before = rows.find((r) => r.id === sale.id);
      const delta = sale.credit
        ? creditCashDelta
        : sale.method === "Dinheiro"
          ? (Number(sale.status === "Pago") -
              Number(before?.status === "Pago")) *
            sale.amount
          : 0;
      if (!delta) continue;
      const paid = delta > 0;
      const amount = Math.abs(delta);
      requireThat(till.open, "Abra o caixa antes de movimentar dinheiro.", 409);
      requireThat(
        paid || till.balance >= amount,
        "Saldo insuficiente. Registre um suprimento antes do estorno.",
        409,
      );
      put({
        ...emptyRecord("till", sale.name),
        shiftId: till.open.id,
        category: paid ? "Recebimento" : "Estorno",
        amount,
        direction: paid ? "Entrada" : "Saída",
      });
    }
  }
}
