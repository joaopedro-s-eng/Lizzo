import { wholeUnit } from "../inventory/units";
import { currentTill } from "../finance/current-till";
import { lineTotal } from "../sales/pricing";
import { hasFeature, operational } from "../companies/modules";
import type { Entry } from "@lizzo/contracts/records/entry";
import type { Config } from "@lizzo/contracts/companies/config";
import { emptyRecord } from "../records/entry";
import { requireThat } from "../errors";
import { money, inputSchema } from "@lizzo/contracts/operations/input";
import { permit } from "./permissions";
import { calcQty } from "../inventory/quantity";

export function beginTransaction(
  rows: Entry[],
  config: Config,
  op: string,
  raw: unknown,
  permissions: string[],
  operator?: string,
  register: { id: string; name: string; cashier?: string } = {
    id: "main",
    name: "Caixa principal",
  },
  operatorId?: string,
) {
  const input = inputSchema.parse(raw);
  const kind = input.kind;
  permit(permissions, kind);
  if (input.adjustment)
    requireThat(
      op === "sell" && hasFeature(config, "discount"),
      "Descontos indisponíveis para esta operação.",
      403,
    );
  if (
    op === "receive" ||
    op === "move" ||
    op === "variants" ||
    op === "void" ||
    op === "till"
  )
    requireThat(
      hasFeature(config, op),
      "Função desativada para esta empresa.",
      403,
    );
  requireThat(
    operational(config).includes(kind) || kind === "moves",
    "Recurso inválido.",
  );
  const prior = input.id
    ? rows.find((r) => r.id === input.id && r.kind === kind)
    : undefined;
  if (input.id) requireThat(prior, "Registro indisponível.", 404);
  // Consultas do mesmo comando enxergam alterações já planejadas. Duas linhas do
  // mesmo produto precisam consumir o saldo acumulado antes de gravar o lote.
  const changes = new Map<string, Entry>();
  const put = (entry: Entry) => {
    if (rows.some((r) => r.id === entry.id)) {
      entry.updatedAt = Date.now();
      entry.updatedBy = operator;
    } else {
      entry.operator = operator;
      entry.operatorId = operatorId;
      if (
        entry.kind === "till" ||
        (entry.kind === "sales" &&
          config.enabled.includes("finance") &&
          hasFeature(config, "till"))
      ) {
        entry.registerId = register.id;
        entry.registerName = register.name;
        entry.cashier = register.cashier;
      }
    }
    changes.set(entry.id, entry);
    return entry;
  };
  const lookup = (key: string, recordKind: string) => {
    const row = changes.get(key) || rows.find((r) => r.id === key);
    requireThat(
      row && row.kind === recordKind && row.status !== "Arquivado",
      "Cadastro indisponível. Atualize a tela.",
    );
    return row;
  };
  function link(key: string | undefined, target: string) {
    if (!key) return "";
    permit(permissions, target);
    return lookup(key, target).id;
  }
  function adjust(
    key: string,
    delta: number,
    reason: string,
    sale?: string,
    cost?: number,
  ) {
    const product = lookup(key, "stock");
    requireThat(
      !wholeUnit(product.unit, config.units) || Number.isInteger(delta),
      "Use quantidades inteiras para esta unidade.",
    );
    const remaining = calcQty(product.quantity! + delta);
    requireThat(
      remaining >= 0,
      "Estoque insuficiente para " + product.name + ".",
      409,
    );
    requireThat(remaining <= 999999999, "Quantidade acima do limite.");
    put({ ...product, quantity: remaining, cost: cost ?? product.cost });
    put({
      ...emptyRecord("moves", product.name),
      product: key,
      quantity: Math.abs(delta),
      direction: delta < 0 ? "Saída" : "Entrada",
      category: reason,
      amount: money.parse(
        lineTotal(Math.abs(delta), cost ?? product.cost ?? 0),
      ),
      unit: product.unit,
      ...(op === "receive"
        ? {
            documentNo: input.documentNo,
            notes: input.notes,
            cost: cost ?? product.cost,
          }
        : {}),
      sale,
    });
  }
  if (prior?.sale && ["delivery", "kitchen"].includes(kind)) {
    requireThat(
      lookup(prior.sale, "sales").status !== "Cancelado",
      "A venda já foi estornada.",
    );
  }
  const till = currentTill(rows, register.id);
  return {
    input,
    kind,
    prior,
    changes,
    put,
    lookup,
    link,
    adjust,
    till,
    config,
    permissions,
    operator,
    operatorId,
    register,
    rows,
    op,
  };
}

export type Transaction = ReturnType<typeof beginTransaction>;
