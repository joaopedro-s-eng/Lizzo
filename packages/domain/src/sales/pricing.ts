import type { ItemLine } from "@lizzo/contracts/records/entry";
import type {
  Promotion,
  Adjustment,
  Discount,
} from "@lizzo/contracts/sales/pricing";

// Quantidades em milésimos e preços em centavos. Arredonde uma vez por linha.
export function lineTotal(quantity: number, cents: number) {
  return Math.round((Math.round(quantity * 1000) * cents) / 1000);
}

type Quote = {
  subtotal: number;
  total: number;
  discount?: Discount;
  error?: string;
};

export const activeOn = (p: Promotion, date: string) =>
  p.active && (!p.start || date >= p.start) && (!p.end || date <= p.end);

export function quoteSale(
  lines: ItemLine[],
  adjustment: Adjustment | undefined,
  promotions: Promotion[] | undefined,
  date: string,
): Quote {
  const subtotal = lines.reduce(
    (n, l) => n + lineTotal(l.quantity, l.price),
    0,
  );
  const base = { subtotal, total: subtotal };
  const fail = (error: string) => ({ ...base, error });
  if (!Number.isSafeInteger(subtotal) || subtotal > 99999999999)
    return fail("O valor excede o limite por venda.");
  if (!adjustment) return base;
  const rule =
    adjustment.type === "promotion"
      ? promotions?.find((p) => p.id === adjustment.id)
      : adjustment;
  if (!rule)
    return fail("Promoção indisponível. Escolha outra ou retire o desconto.");
  if ("active" in rule) {
    if (!activeOn(rule, date))
      return fail("Promoção inativa ou fora da validade.");
    if (
      rule.cpf &&
      !(adjustment.type === "promotion" && adjustment.cpfConfirmed)
    )
      return fail(
        "Confirme o CPF na frente de caixa para aplicar esta promoção.",
      );
  }
  const target = "product" in rule ? rule.product : undefined;
  const eligible = target ? lines.filter((l) => l.product === target) : lines;
  if (!eligible.length) return fail("O item do desconto não está na compra.");
  const basis = target
    ? eligible.reduce((n, l) => n + lineTotal(l.quantity, l.price), 0)
    : subtotal;
  const { type, value } = rule;
  let amount: number;
  switch (type) {
    case "percent":
      amount = Math.round((basis * value) / 10000);
      break;
    case "fixed":
      amount = value;
      break;
    case "total":
      amount = subtotal - value;
      break;
    case "unit":
      amount =
        basis - eligible.reduce((n, l) => n + lineTotal(l.quantity, value), 0);
      break;
  }
  if (amount <= 0 || amount >= basis)
    return fail("O desconto deve reduzir o preço e manter um valor positivo.");
  const discount: Discount = {
    type,
    value,
    amount,
    product: target,
    label: "name" in rule ? rule.name : rule.reason,
    ...("id" in rule
      ? { promotionId: rule.id, cpfConfirmed: rule.cpf || undefined }
      : {}),
  };
  return { subtotal, total: subtotal - amount, discount };
}
