import { promotionCatalog } from "../sales/pricing";
import { unitCatalog } from "../inventory/units";
import { labelSchema } from "../inventory/labels";
import { z } from "zod";
import { options, functions, supportScopes } from "./modules";

export const title = z
  .string()
  .trim()
  .min(1, "Preencha os campos obrigatórios.")
  .max(120);

export const safeKey = z.string().regex(/^[a-z][a-z0-9-]{0,50}$/);

export const customSchema = z.object({
  key: safeKey.regex(/^mod-/),
  label: title,
  fields: z
    .array(
      z.object({
        key: safeKey,
        label: title,
        type: z.enum(["text", "number", "date", "money", "check"]),
      }),
    )
    .max(14),
});

export type ExtraModule = z.infer<typeof customSchema>;

export const appearanceSchema = z.object({
  menu: z.enum(["left", "right", "top"]),
  actions: z.enum(["start", "end", "below"]),
  shape: z.enum(["square", "round", "pill"]),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
});

export type Appearance = z.infer<typeof appearanceSchema>;

export const configSchema = z
  .object({
    name: title,
    sector: title,
    pixAccount: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,48}$/)
      .optional(),
    receiptInfo: z
      .object({
        taxId: z.string().trim().max(20),
        stateId: z.string().trim().max(25),
        address: z.string().trim().max(120),
      })
      .optional(),
    brand: title,
    accent: z.string().regex(/^#[0-9a-f]{6}$/i),
    logo: z.string().regex(/^(?:|[a-f0-9-]{36})$/),
    enabled: z.array(safeKey).max(70),
    custom: z.array(customSchema).max(40),
    names: z.record(safeKey, title),
    compact: z.boolean(),
    units: unitCatalog.optional(),
    promotions: promotionCatalog.optional(),
    labelTemplates: z.array(labelSchema).max(20).optional(),
    appearance: appearanceSchema.optional(),
    layout: z.enum(["original", "ocean", "violet", "graphite"]).optional(),
    disabled: z
      .array(z.enum(Object.keys(functions) as [string, ...string[]]))
      .max(30)
      .optional(),
    supportBlocked: z
      .array(safeKey.refine((k) => Object.hasOwn(supportScopes, k)))
      .max(30)
      .optional(),
  })
  .refine(
    (c) =>
      (!c.enabled.includes("expiry") || c.enabled.includes("stock")) &&
      (!c.enabled.includes("commission") ||
        ["staff", "sales"].every((k) => c.enabled.includes(k))) &&
      new Set(c.enabled).size === c.enabled.length &&
      c.enabled.every(
        (id) => options.includes(id) || c.custom.some((m) => m.key === id),
      ) &&
      new Set(c.custom.map((m) => m.key)).size === c.custom.length &&
      Object.keys(c.names).every(
        (id) => options.includes(id) || c.custom.some((m) => m.key === id),
      ),
    "Módulo inválido.",
  );

export type Config = z.infer<typeof configSchema>;
