export const sources = {
  food: "openfoodfacts",
  product: "openproductsfacts",
  beauty: "openbeautyfacts",
  petfood: "openpetfoodfacts",
} as const;

export type Source = (typeof sources)[keyof typeof sources];

export function catalogLink(source: CatalogProduct["source"], gtin: string) {
  if (source === "cosmos")
    return "https://cosmos.bluesoft.com.br/produtos/" + gtin;
  if (source === "upcitemdb") return "https://www.upcitemdb.com/upc/" + gtin;
  return origin(source) + "/product/" + gtin;
}

export type CatalogProduct = {
  name: string;
  brand?: string;
  category?: string;
  source: Source | "upcitemdb" | "cosmos";
  sourceUrl: string;
};

export const origin = (source: Source) => `https://world.${source}.org`;
