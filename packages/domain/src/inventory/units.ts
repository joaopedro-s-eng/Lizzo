import { type Unit, unitKey, integral } from "@lizzo/contracts/inventory/units";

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
