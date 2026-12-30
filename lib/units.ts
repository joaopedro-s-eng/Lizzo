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
const integral = /^(un|unid|unidade|fardo|fd|par|d[uú]zia)$/i;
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

export function wholeUnit(symbol = "un", custom?: Unit[]) {
  const key = unitKey(symbol);
  const unit = custom?.find((u) => unitKey(u.symbol) === key);
  return unit ? !unit.fractional : integral.test(key);
}

export function quantityLimits(symbol?: string, custom?: Unit[]) {
  const step = wholeUnit(symbol, custom) ? 1 : 0.001;
  return { min: step, step };
}

export function incompatibleUnitChange(
  previous: Unit[] | undefined,
  next: Unit[] | undefined,
  products: { unit?: string }[],
) {
  const used = new Set(products.map((p) => unitKey(p.unit ?? "un")));
  const before = new Map(
    previous?.map((u) => [unitKey(u.symbol), u.fractional]),
  );
  const after = new Map(next?.map((u) => [unitKey(u.symbol), u.fractional]));
  for (const symbol of used) {
    if (before.has(symbol) && !after.has(symbol)) return true;
    const fractional = !integral.test(symbol);
    if (
      (before.get(symbol) ?? fractional) !== (after.get(symbol) ?? fractional)
    )
      return true;
  }
  return false;
}
