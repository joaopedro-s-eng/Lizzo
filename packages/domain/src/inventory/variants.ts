import { emptyRecord } from "../records/entry";
import { requireThat } from "../errors";
import type { Transaction } from "../operations/transaction";

export function createVariants(tx: Transaction) {
  const { input, kind, prior, put, rows } = tx;
  requireThat(
    kind === "stock" &&
      prior &&
      !prior.parentId &&
      prior.status !== "Arquivado" &&
      input.variants,
    "Selecione um produto ativo para criar a grade.",
  );
  const used = new Set(
    rows
      .filter((r) => r.parentId === prior.id)
      .map((r) => r.variant?.toLowerCase()),
  );
  for (const variant of input.variants) {
    requireThat(
      !used.has(variant.toLowerCase()),
      "Combinação já cadastrada. Confira a grade e os produtos arquivados.",
      409,
    );
    used.add(variant.toLowerCase());
    const name = prior.name + " · " + variant;
    requireThat(
      name.length <= 120,
      "Encurte o nome do produto ou a combinação.",
    );
    put({
      ...emptyRecord("stock", name),
      parentId: prior.id,
      variant,
      quantity: 0,
      unit: prior.unit,
      cost: prior.cost,
      amount: prior.amount,
      category: prior.category,
      brand: prior.brand,
      photo: prior.photo,
      min: 0,
    });
  }
}
