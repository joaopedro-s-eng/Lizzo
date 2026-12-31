import { hasFeature } from "../companies/modules";
import { lineTotal } from "./pricing";
import type { Entry, ItemLine } from "@lizzo/contracts/records/entry";
import type { Session } from "@lizzo/contracts/workspace/session";
import { wholeUnit } from "../inventory/units";
import type { Unit } from "@lizzo/contracts/inventory/units";
import { normalizeGtin, gtinKey } from "../inventory/gtin";

export function canCheckout(s: Session) {
  return (
    s.org.config.enabled.includes("sales") &&
    hasFeature(s.org.config, "checkout") &&
    (!s.operator || s.operator.rights.includes("sell"))
  );
}
export const normalizeSearch = (word: string) =>
  word
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export function lookupCode(products: Entry[], value: string) {
  const code = value.trim().toLowerCase();
  if (!code) return [];
  const gtin = normalizeGtin(code);
  return products.filter(
    (p) =>
      p.kind === "stock" &&
      p.status !== "Arquivado" &&
      (p.sku?.trim().toLowerCase() === code ||
        (gtin && p.gtin && gtinKey(p.gtin) === gtinKey(gtin))),
  );
}
export function validCpf(value: string) {
  const digits = value.replace(/[.\s-]/g, "");
  if (!/^\d{11}$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;
  for (const n of [9, 10]) {
    const sum = [...digits.slice(0, n)].reduce(
      (s, d, i) => s + Number(d) * (n + 1 - i),
      0,
    );
    if (((sum * 10) % 11) % 10 !== Number(digits[n])) return false;
  }
  return true;
}
export function asCents(value: string) {
  const input = value.trim().replace(",", ".");
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(input)) return null;
  return Math.round(Number(input) * 100);
}
export function cartError(line: ItemLine, product?: Entry, units?: Unit[]) {
  if (
    line.product &&
    (!product || product.id !== line.product || product.status === "Arquivado")
  )
    return "Produto indisponível. Retire o item e atualize o estoque.";
  if (
    !(line.quantity > 0) ||
    line.quantity > 999999999 ||
    Math.round(line.quantity * 1000) / 1000 !== line.quantity
  )
    return "Informe uma quantidade positiva com até três casas decimais.";
  if (
    product &&
    wholeUnit(product.unit, units) &&
    !Number.isInteger(line.quantity)
  )
    return "Use uma quantidade inteira para " + product.name + ".";
  if (product && line.quantity > (product.quantity ?? 0))
    return "Estoque insuficiente para " + product.name + ".";
  if (product && product.amount !== line.price)
    return "O preço mudou. Inclua o produto novamente.";
  if (
    !Number.isSafeInteger(line.price) ||
    line.price <= 0 ||
    lineTotal(line.quantity, line.price) < 1
  )
    return "Confira o preço e a quantidade de " + line.name + ".";
  return "";
}
export function addToCart(
  cart: ItemLine[],
  line: ItemLine,
  product?: Entry,
  units?: Unit[],
) {
  const invalid = cartError(line, product, units);
  if (invalid) return { cart, error: invalid };
  const index = cart.findIndex(
    (row) => row.product && row.product === line.product,
  );
  const current = cart[index];
  if (!current && cart.length >= 80)
    return { cart, error: "Limite de 80 itens por venda." };
  const next = current
    ? {
        ...current,
        quantity: Math.round((current.quantity + line.quantity) * 1000) / 1000,
      }
    : line;
  const error = cartError(next, product, units);
  if (error) return { cart, error };
  return {
    cart: current
      ? cart.map((row, i) => (i === index ? next : row))
      : [...cart, next],
    error: "",
  };
}
export function productLine(product: Entry, quantity: number): ItemLine {
  return {
    name: product.name,
    product: product.id,
    quantity,
    price: product.amount,
    category: product.category,
  };
}
