import { z } from "zod";

const definitions = [
  ["un", "Unidade"],
  ["kg", "Quilograma"],
  ["g", "Grama"],
  ["L", "Litro"],
  ["ml", "Mililitro"],
  ["m", "Metro"],
  ["m²", "Metro quadrado"],
  ["m³", "Metro cúbico"],
  ["cx", "Caixa"],
  ["pct", "Pacote"],
  ["fardo", "Fardo"],
  ["dúzia", "Dúzia"],
  ["par", "Par"],
  ["rolo", "Rolo"],
  ["saco", "Saco"],
] as const;

export const unitSymbol = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._/%×-]*$/u);

const unitSchema = z.object({
  symbol: unitSymbol,
  name: z.string().trim().min(1).max(64),
  fractional: z.boolean(),
});

export type Unit = z.infer<typeof unitSchema>;

export const unitKey = (s: string) =>
  s.trim().replace(/\s+/g, " ").normalize("NFC").toLocaleLowerCase("pt-BR");

// Mantém as regras de fracionamento dos produtos e das embalagens anteriores.
export const integral = /^(un|unid|unidade|fardo|fd|par|d[uú]zia)$/i;

export const defaultUnits: Unit[] = definitions.map(([symbol, name]) => ({
  symbol,
  name,
  fractional: !integral.test(symbol),
}));

const reserved = new Set(defaultUnits.map((u) => unitKey(u.symbol)));

export const unitCatalog = z
  .array(unitSchema)
  .max(80)
  .refine((items) => {
    const keys = items.map((u) => unitKey(u.symbol));
    return (
      keys.every((k) => !reserved.has(k) && !integral.test(k)) &&
      new Set(keys).size === keys.length
    );
  }, "Essa sigla já existe ou é reservada.");
