import { quoteSale } from "./pricing";
import { emptyRecord } from "../records/entry";
import { methods, statuses } from "@lizzo/contracts/records/options";
import { today } from "../format/dates";
import { uid } from "../records/identity";
import { requireThat } from "../errors";
import { money } from "@lizzo/contracts/operations/input";
import { permit } from "../operations/permissions";
import type { Transaction } from "../operations/transaction";

export function sell(tx: Transaction) {
  const {
    input,
    kind,
    prior,
    put,
    lookup,
    link,
    adjust,
    config,
    permissions,
    operator,
  } = tx;
  requireThat(
    kind === "sales" && input.lines && !prior,
    "Adicione itens à venda.",
  );
  const sale = emptyRecord(
    "sales",
    "Venda #" + uid().slice(0, 6).toUpperCase(),
  );
  const lines = input.lines.map((l) => {
    if (!l.product) return l;
    permit(permissions, "stock");
    const p = lookup(l.product, "stock");
    requireThat(
      p.amount === l.price,
      "O preço mudou. Atualize o carrinho.",
      409,
    );
    adjust(p.id, -l.quantity, sale.name, sale.id);
    return {
      ...l,
      name: p.name,
      category: p.category,
      price: p.amount,
      unit: p.unit,
    };
  });
  const quote = quoteSale(lines, input.adjustment, config.promotions, today());
  requireThat(!quote.error, quote.error || "Desconto inválido.");
  const amount = money.positive().parse(quote.total);
  if (input.adjustment)
    requireThat(
      input.amount === amount,
      "O total mudou. Revise o desconto antes de cobrar.",
      409,
    );
  const employee = link(input.employee, "staff"),
    customer = link(input.customer, "clients");
  const rate =
    employee && config.enabled.includes("commission")
      ? lookup(employee, "staff").rate || 0
      : 0;
  const credit = input.method === "Fiado";
  if (credit) {
    requireThat(
      customer && input.due && input.due >= today(),
      "Para vender fiado, escolha um cliente e um vencimento a partir de hoje.",
    );
    requireThat(
      permissions.includes("finance") && config.enabled.includes("finance"),
      "O fiado exige o Financeiro.",
      403,
    );
  }
  const status = credit || input.status === "Pendente" ? "Pendente" : "Pago";
  const due = input.due || today();
  if (status === "Pendente")
    requireThat(due >= today(), "O vencimento deve ser a partir de hoje.");
  const method = credit
    ? "Fiado"
    : methods.includes(input.method || "")
      ? input.method
      : "Pix";
  put({
    ...sale,
    ...(quote.discount ? { discount: quote.discount } : {}),
    buyer: customer ? lookup(customer, "clients").name : "Consumidor final",
    seller: employee ? lookup(employee, "staff").name : operator,
    credit,
    ...(credit ? { remaining: amount } : {}),
    amount,
    lines,
    method,
    customer,
    employee,
    bonus: Math.round((amount * rate) / 100),
    status,
    category: lines[0].category || "Vendas",
    notes: input.notes,
    due,
  });
  if (config.enabled.includes("finance"))
    put({
      ...emptyRecord("finance", sale.name),
      sale: sale.id,
      amount,
      due,
      category: credit ? "Fiado" : "Vendas",
      credit,
      method,
      direction: "Entrada",
      status,
      customer,
    });
  if (input.delivery) {
    permit(permissions, "delivery");
    requireThat(input.address, "Informe o endereço de entrega.");
    put({
      ...emptyRecord("delivery", sale.name),
      category: "Entrega",
      address: input.address,
      customer,
      sale: sale.id,
      status: statuses.delivery[0],
      notes: input.notes,
    });
  }
  if (input.kitchen) {
    permit(permissions, "kitchen");
    put({
      ...emptyRecord("kitchen", sale.name),
      sale: sale.id,
      status: statuses.kitchen[0],
      customer,
      notes:
        lines.map((l) => l.quantity + " × " + l.name).join("\n") +
        "\n" +
        (input.notes || ""),
    });
  }
}
