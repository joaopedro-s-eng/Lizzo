import { z } from "zod";

export const captions = {
  name: "Produto",
  store: "Loja",
  note: "Texto livre",
  unit: "Preço por medida",
  sku: "Referência",
  barcode: "Código de barras",
  price: "Preço",
};

export type Field = keyof typeof captions;

const size = z.number().int().min(2).max(100);

const position = z.number().int().min(0).max(98);

const fieldSchema = z
  .object({
    key: z.enum(Object.keys(captions) as [Field, ...Field[]]),
    x: position,
    y: position,
    w: size,
    h: size,
    visible: z.boolean(),
    mask: z.boolean(),
  })
  .strict()
  .refine((f) => f.x + f.w <= 100 && f.y + f.h <= 100);

const color = z.string().regex(/^#[a-f0-9]{6}$/i);

export const labelSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    width: z.number().int().min(30).max(190),
    height: z.number().int().min(20).max(140),
    paper: color,
    ink: color,
    font: z.enum(["Arial", "Georgia", "monospace"]),
    note: z.string().max(80),
    background: z.string().uuid().optional(),
    fields: z.array(fieldSchema).length(Object.keys(captions).length),
  })
  .strict()
  .refine(
    (t) =>
      new Set(t.fields.map((f) => f.key)).size === t.fields.length &&
      t.fields.some((f) => f.key === "price" && f.visible) &&
      t.paper.toLowerCase() !== t.ink.toLowerCase(),
  );

export type LabelModel = z.infer<typeof labelSchema>;

export type LabelField = LabelModel["fields"][number];

export const savedLabel = z
  .object({
    version: z.literal(1),
    model: labelSchema.refine((m) => !m.background),
    image: z
      .string()
      .max(5400000)
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/)
      .optional(),
  })
  .strict();
