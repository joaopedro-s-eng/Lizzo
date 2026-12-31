import { adjustmentSchema } from "../sales/pricing";
import { unitSymbol } from "../inventory/units";
import { z } from "zod";
import { catalogSources } from "../records/entry";
import { title } from "../companies/config";

const text = z.string().trim().max(260);

const notes = z.string().trim().max(2000);

export const money = z.number().int().min(0).max(99999999999);

export const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (d) =>
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().slice(0, 10) === d,
    "Data inválida.",
  );

const quantity = z.number().min(0).max(999999999).multipleOf(0.001);

export const id = z.string().uuid();

const line = z.object({
  name: title,
  price: money,
  quantity: quantity.positive(),
  product: z.union([id, z.literal("")]),
  category: text,
});

export const inputSchema = z.object({
  adjustment: adjustmentSchema.optional(),
  documentNo: z.string().trim().max(100).optional(),
  variants: z.array(z.string().trim().min(1).max(90)).min(1).max(60).optional(),
  receipt: z
    .array(
      z.object({
        product: id,
        quantity: quantity.positive(),
        cost: money.optional(),
      }),
    )
    .min(1)
    .max(100)
    .optional(),
  kind: title,
  id: id.optional(),
  name: text.optional(),
  date: date.optional(),
  amount: money.optional(),
  cost: money.optional(),
  quantity: quantity.optional(),
  min: quantity.optional(),
  direction: z.enum(["Entrada", "Saída"]).optional(),
  category: text.optional(),
  status: text.optional(),
  notes: notes.optional(),
  customer: text.optional(),
  supplier: text.optional(),
  employee: text.optional(),
  method: text.optional(),
  due: date.or(z.literal("")).optional(),
  phone: text.optional(),
  email: text.optional(),
  address: text.optional(),
  rate: z.number().min(0).max(100).optional(),
  unit: unitSymbol.optional(),
  expiry: date.or(z.literal("")).optional(),
  photo: text.optional(),
  lot: text.optional(),
  sku: text.optional(),
  gtin: text.optional(),
  brand: text.optional(),
  catalogSource: z
    .custom<keyof typeof catalogSources>(
      (v) => typeof v === "string" && Object.hasOwn(catalogSources, v),
    )
    .or(z.literal(""))
    .optional(),
  product: text.optional(),
  time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
  duration: z.number().int().min(1).max(1440).optional(),
  driver: text.optional(),
  lines: z.array(line).min(1).max(80).optional(),
  delivery: z.boolean().optional(),
  kitchen: z.boolean().optional(),
  custom: z.record(z.string().max(70), text).optional(),
});
