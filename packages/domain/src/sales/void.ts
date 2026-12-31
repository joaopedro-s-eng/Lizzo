import { requireThat } from "../errors";
import type { Transaction } from "../operations/transaction";

export function voidSale(tx: Transaction) {
  const { kind, prior, put, adjust, config, permissions, rows } = tx;
  let creditCashDelta = 0;
  requireThat(
    kind === "sales" && prior && prior.status !== "Cancelado",
    "Venda indisponível para estorno.",
  );
  if (prior.credit) {
    requireThat(
      permissions.includes("finance"),
      "O estorno do fiado exige acesso ao Financeiro.",
      403,
    );
    creditCashDelta = -rows
      .filter(
        (e) =>
          e.sale === prior.id &&
          e.kind === "finance" &&
          e.status === "Pago" &&
          e.method === "Dinheiro",
      )
      .reduce((sum, e) => sum + e.amount, 0);
  }
  for (const l of prior.lines || [])
    if (l.product) {
      requireThat(
        config.enabled.includes("stock"),
        "Reative o estoque para devolver os produtos.",
      );
      adjust(l.product, l.quantity, "Estorno de " + prior.name, prior.id);
    }
  for (const e of rows.filter(
    (r) => r.sale === prior.id && r.kind !== "moves",
  )) {
    requireThat(
      config.enabled.includes(e.kind),
      "Reative os módulos vinculados antes de estornar a venda.",
    );
    put({ ...e, status: "Cancelado" });
  }
  put({
    ...prior,
    status: "Cancelado",
    ...(prior.credit ? { remaining: 0 } : {}),
  });
  return creditCashDelta;
}
