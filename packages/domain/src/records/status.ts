import { hasFeature } from "../companies/modules";
import { statuses } from "@lizzo/contracts/records/options";
import { today } from "../format/dates";
import { requireThat } from "../errors";
import { overlap } from "../scheduling/conflicts";
import type { Transaction } from "../operations/transaction";

export function archiveEntry(tx: Transaction) {
  const { kind, prior, put, lookup, rows } = tx;
  if (kind === "stock" && prior) {
    requireThat(
      !rows.some((r) => r.parentId === prior.id && r.status !== "Arquivado"),
      "Arquive antes as variações ativas.",
    );
    if (prior.parentId) lookup(prior.parentId, "stock");
  }
  requireThat(
    prior &&
      ![
        "finance",
        "sales",
        "moves",
        "kitchen",
        "calendar",
        "delivery",
      ].includes(kind),
    "Registro não arquivável.",
  );
  put({
    ...prior,
    status: prior.status === "Arquivado" ? "Ativo" : "Arquivado",
  });
}

export function changeStatus(tx: Transaction) {
  const { input, kind, prior, put, lookup, config, rows } = tx;
  requireThat(
    prior && input.status && statuses[kind]?.includes(input.status),
    "Situação inválida.",
  );
  const after = { ...prior, status: input.status };
  if (kind === "finance") {
    requireThat(
      !prior.sale || input.status !== "Cancelado",
      "Cancele a venda para estornar este lançamento.",
    );
    if (prior.sale) {
      if (prior.status === "Pago" && input.status !== "Pago")
        requireThat(
          hasFeature(config, "void"),
          "Estorno desativado para esta empresa.",
          403,
        );
      requireThat(
        !prior.credit,
        "Para quitar o fiado, abra a venda vinculada.",
      );
      const sale = lookup(prior.sale, "sales");
      requireThat(sale.status !== "Cancelado", "Venda cancelada.");
      put({ ...sale, status: input.status });
    }
    if (input.status === "Pago") after.date = today();
  }
  if (kind === "calendar") overlap(rows, after);
  put(after);
}
