import { requireThat } from "../errors";
import type { Transaction } from "../operations/transaction";

export function receiveStock(tx: Transaction) {
  const { input, kind, prior, adjust, rows } = tx;
  requireThat(
    kind === "moves" && input.receipt && !prior,
    "Confira os itens da entrada.",
  );
  if (input.documentNo) {
    const ref = input.documentNo.toLowerCase();
    requireThat(
      !rows.some(
        (r) => r.kind === "moves" && r.documentNo?.toLowerCase() === ref,
      ),
      "Documento já recebido nesta empresa.",
      409,
    );
  }
  for (const line of input.receipt) {
    adjust(
      line.product,
      line.quantity,
      input.documentNo ? "Doc. " + input.documentNo : "Entrada manual",
      undefined,
      line.cost,
    );
  }
}

export function moveStock(tx: Transaction) {
  const { input, kind, adjust } = tx;
  requireThat(
    kind === "moves" && input.product && input.quantity && input.direction,
    "Informe o produto e a quantidade.",
  );
  adjust(
    input.product,
    input.quantity * (input.direction === "Entrada" ? 1 : -1),
    input.notes || "Ajuste manual",
  );
}
