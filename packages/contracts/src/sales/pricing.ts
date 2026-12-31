import { z } from "zod";

const positive = z.number().int().positive().max(99999999999);

const percent = positive.max(9999);

// 100 = 1%, sem vendas gratuitas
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
