// Preserve leading zeroes. The modulo-10 check digit and the preceding
// digits have alternating weights of 1 and 3, starting from the right.
export function normalizeGtin(value: string): string | null {
  const digits = value.replace(/[\s-]/g, "");
  if (!/^(?:\d{8}|\d{12,14})$/.test(digits) || /^0+$/.test(digits))
    return null;
  let sum = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    sum += Number(digits[i]) * ((digits.length - i) % 2 ? 1 : 3);
  }
  return sum % 10 === 0 ? digits : null;
}

// A UPC-A may also be read as an EAN-13 with a leading zero.
export const gtinKey = (gtin: string) => gtin.padStart(14, "0");

export function findProductByGtin<T extends { kind: string; gtin?: string }>(
  entries: T[],
  gtin: string,
) {
  const key = gtinKey(gtin);
  return entries.find(
    (e) => e.kind === "stock" && e.gtin && gtinKey(e.gtin) === key,
  );
}
