import { z } from "zod";
import type { ItemLine } from "./business";

// Quantidades em milésimos e preços em centavos. Arredonde uma vez por linha.
export function lineTotal(quantity: number, cents: number) {
  return Math.round((Math.round(quantity * 1000) * cents) / 1000);
}

const positive = z.number().int().positive().max(99999999999);
const percent = positive.max(9999); // 100 = 1%, sem vendas gratuitas
const product = z.string().uuid();
const reason = z.string().trim().min(1).max(80);
const day = z.string().date().or(z.literal(""));
export const promotionSchema = z
  .object({
    id: z.string().uuid(),
    name: reason,
    active: z.boolean(),
    cpf: z.boolean(),
    type: z.enum(["percent", "fixed"]),
    value: positive,
    start: day,
    end: day,
    product: product.optional(),
  })
  .refine(
    (p) => p.type !== "percent" || p.value < 10000,
    "O percentual deve ser menor que 100%.",
  )
  .refine(
    (p) => !p.start || !p.end || p.start <= p.end,
    "O fim deve ser igual ou posterior ao início.",
  );
export type Promotion = z.infer<typeof promotionSchema>;
export const promotionCatalog = z
  .array(promotionSchema)
  .max(60)
  .refine(
    (list) =>
      new Set(list.map((p) => p.id)).size === list.length &&
      new Set(list.map((p) => p.name.toLocaleLowerCase("pt-BR"))).size ===
        list.length,
    "Promoção duplicada.",
  );
export const adjustmentSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("promotion"),
      id: z.string().uuid(),
      cpfConfirmed: z.boolean().optional(),
    })
    .strict(),
  z.object({ type: z.literal("percent"), value: percent, reason }).strict(),
  z.object({ type: z.literal("fixed"), value: positive, reason }).strict(),
  z.object({ type: z.literal("total"), value: positive, reason }).strict(),
  z
    .object({ type: z.literal("unit"), value: positive, product, reason })
    .strict(),
]);
export type Adjustment = z.infer<typeof adjustmentSchema>;
export type Discount = {
  label: string;
  amount: number;
  type: "percent" | "fixed" | "total" | "unit";
  value: number;
  promotionId?: string;
  product?: string;
  cpfConfirmed?: boolean;
};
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
