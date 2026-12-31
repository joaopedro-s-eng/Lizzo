import { z } from "zod";
import { hasFeature } from "../companies/modules";
import { emptyRecord } from "../records/entry";
import { requireThat } from "../errors";
import { money } from "@lizzo/contracts/operations/input";
import type { Transaction } from "../operations/transaction";

export function recordTillEvent(tx: Transaction) {
  const { input, kind, prior, put, till, config, rows } = tx;
  requireThat(kind === "finance" && !prior, "Operação de caixa inválida.");
  const action = z
    .enum(["Abertura", "Sangria", "Suprimento", "Fechamento"])
    .parse(input.category);
  const amount = money.parse(input.amount);
  const opening = action === "Abertura";
  if (action === "Sangria" || action === "Suprimento")
    requireThat(
      hasFeature(config, action === "Sangria" ? "withdraw" : "deposit"),
      "Operação desativada para esta empresa.",
      403,
    );
  requireThat(
    opening ? !till.open : !!till.open,
    opening ? "Já existe um caixa aberto." : "Abra o caixa primeiro.",
    409,
  );
  if (action === "Sangria" || action === "Suprimento")
    requireThat(amount > 0 && input.notes, "Informe valor positivo e motivo.");
  if (action === "Sangria")
    requireThat(
      amount <= till.balance,
      "Sangria maior que o saldo disponível.",
      409,
    );
  const event = emptyRecord("till", action);
  const shiftTotals: Record<string, number> = {};
  if (action === "Fechamento") {
    for (const sale of rows) {
      if (sale.kind !== "sales") continue;
      for (const paid of sale.collections ?? []) {
        if (paid.shiftId === till.open?.id && paid.method !== "Dinheiro")
          shiftTotals[paid.method] =
            (shiftTotals[paid.method] ?? 0) + paid.amount;
      }
    }
    shiftTotals.Dinheiro = till.items
      .filter((e) => e.category === "Recebimento")
      .reduce((v, e) => v + e.amount, 0);
  }
  put({
    ...event,
    shiftTotals: action === "Fechamento" ? shiftTotals : undefined,
    shiftId: till.open?.id ?? event.id,
    category: action,
    amount,
    notes: input.notes,
    expected: action === "Fechamento" ? till.balance : undefined,
    direction:
      action === "Sangria"
        ? "Saída"
        : action === "Fechamento"
          ? undefined
          : "Entrada",
  });
}
