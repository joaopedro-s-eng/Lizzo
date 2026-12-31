import type { Entry } from "@lizzo/contracts/records/entry";
import { normalizeGtin, gtinKey } from "./gtin";
import type {
  Field,
  LabelModel,
  LabelField,
} from "@lizzo/contracts/inventory/labels";

const f = (
  key: Field,
  x: number,
  y: number,
  w: number,
  h: number,
  visible = true,
): LabelField => ({ key, x, y, w, h, visible, mask: false });

export const presets: LabelModel[] = [
  {
    name: "Gôndola",
    width: 100,
    height: 35,
    paper: "#ffeb36",
    ink: "#141414",
    font: "Arial",
    note: "",
    fields: [
      f("name", 3, 3, 94, 23),
      f("store", 3, 30, 33, 10),
      f("note", 3, 41, 33, 9),
      f("unit", 3, 51, 33, 10),
      f("sku", 3, 62, 33, 8),
      f("barcode", 3, 71, 33, 26),
      f("price", 38, 28, 60, 69),
    ],
  },
  {
    name: "Compacta",
    width: 60,
    height: 40,
    paper: "#ffffff",
    ink: "#111111",
    font: "Arial",
    note: "",
    fields: [
      f("name", 4, 5, 92, 17),
      f("store", 4, 25, 35, 10, false),
      f("note", 4, 37, 35, 9, false),
      f("unit", 54, 75, 42, 10),
      f("sku", 54, 86, 42, 9),
      f("barcode", 4, 72, 47, 25),
      f("price", 4, 24, 92, 45),
    ],
  },
  {
    name: "Destaque",
    width: 90,
    height: 55,
    paper: "#f1fbf4",
    ink: "#134937",
    font: "Georgia",
    note: "PREÇO ESPECIAL",
    fields: [
      f("name", 4, 18, 92, 16),
      f("store", 4, 4, 43, 10),
      f("note", 49, 4, 47, 10),
      f("unit", 4, 74, 44, 10),
      f("sku", 4, 86, 44, 9),
      f("barcode", 52, 73, 44, 23),
      f("price", 4, 35, 92, 36),
    ],
  },
];

export function labelCode(item: Entry, stock: Entry[]) {
  const gtin = normalizeGtin(item.gtin || "");
  const value = gtin || item.sku?.trim();
  if (!value || !/^[\x20-\x7e]{1,40}$/.test(value)) return;
  const key = normalizeGtin(value);
  if (
    stock.some(
      (p) =>
        p.id !== item.id &&
        (p.sku?.trim().toUpperCase() === value.toUpperCase() ||
          (key && p.gtin && gtinKey(p.gtin) === gtinKey(key))),
    )
  )
    return;
  const format = gtin
    ? (
        { 8: "EAN8", 12: "UPC", 13: "EAN13", 14: "ITF14" } as Record<
          number,
          string
        >
      )[gtin.length]
    : "CODE128";
  return { value, format };
}

export function measurePrice(cents: number, content: number, unit: string) {
  if (
    !Number.isFinite(content) ||
    content <= 0 ||
    !["ml", "L", "g", "kg"].includes(unit)
  )
    return "";
  const price = Math.round(
    (cents * (unit === "ml" || unit === "g" ? 1000 : 1)) / content,
  );
  if (!Number.isSafeInteger(price) || price <= 0) return "";
  return (
    "R$ " +
    (price / 100).toFixed(2).replace(".", ",") +
    " / " +
    (unit === "ml" || unit === "L" ? "L" : "kg")
  );
}

export function sheet(model: LabelModel, a4: boolean) {
  const { width, height } = model;
  const margin = a4 ? 4 : 0,
    gap = a4 ? 2 : 0;
  const cols = a4 ? Math.floor((210 - 2 * margin + gap) / (width + gap)) : 1;
  const rows = a4 ? Math.floor((297 - 2 * margin + gap) / (height + gap)) : 1;
  return {
    cols,
    rows,
    capacity: cols * rows,
    margin,
    gap,
    width: a4 ? 210 : width,
    height: a4 ? 297 : height,
  };
}
