import { z } from "zod";

const sources = {
  food: "openfoodfacts",
  product: "openproductsfacts",
  beauty: "openbeautyfacts",
  petfood: "openpetfoodfacts",
} as const;
type Source = (typeof sources)[keyof typeof sources];
export function catalogLink(source: CatalogProduct["source"], gtin: string) {
  if (source === "cosmos")
    return "https://cosmos.bluesoft.com.br/produtos/" + gtin;
  if (source === "upcitemdb") return "https://www.upcitemdb.com/upc/" + gtin;
  return origin(source) + "/product/" + gtin;
}
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;
export type CatalogProduct = {
  name: string;
  brand?: string;
  category?: string;
  source: Source | "upcitemdb" | "cosmos";
  sourceUrl: string;
};
export class CatalogRateLimitError extends Error {}

const catalogData = z.object({
  code: z.string().optional(),
  status: z.enum(["success", "success_with_warnings", "success_with_errors"]),
  product: z.object({
    code: z.string().optional(),
    product_type: z.enum(["food", "product", "beauty", "petfood"]).optional(),
    product_name_pt: z.string().nullish(),
    product_name: z.string().nullish(),
    generic_name_pt: z.string().nullish(),
    generic_name: z.string().nullish(),
    brands: z.string().nullish(),
    categories_tags_pt: z.array(z.string()).nullish(),
    categories: z.string().nullish(),
  }),
});
const fields = Object.keys(catalogData.shape.product.shape).join(",");
const origin = (source: Source) => `https://world.${source}.org`;
const clean = (value?: string | null) =>
  value?.trim().replace(/\s+/g, " ").slice(0, 120) || undefined;

export async function lookupProduct(
  gtin: string,
  fetcher: Fetcher = fetch,
): Promise<CatalogProduct | null> {
  // A consulta universal pode redirecionar uma vez para um catálogo irmão.
  // Reconstruímos a URL para nunca enviar requisições a um destino arbitrário.
  const signal = AbortSignal.timeout(4000);
  const request = (source: Source) =>
    fetcher(
      `${origin(source)}/api/v3/product/${gtin}?product_type=all&lc=pt&cc=br&fields=${fields}`,
      {
        signal,
        redirect: "manual",
        cache: "no-store",
        headers: { "User-Agent": "Lizzo/0.1.0 (web; cadastro de produtos)" },
      },
    );
  let source: Source = sources.food;
  let response = await request(source);
  if (response.status === 302) {
    const target = new URL(response.headers.get("location") || "").origin;
    const redirect = Object.values(sources).find((s) => origin(s) === target);
    if (!redirect || redirect === source) throw new Error("Destino inválido.");
    source = redirect;
    response = await request(source);
  }
  if (response.status === 404) return null;
  if (response.status === 429) throw new CatalogRateLimitError();
  if (!response.ok) throw new Error("Catálogo indisponível.");

  const { product, code } = catalogData.parse(await response.json());
  if (!code && !product.code) return null;
  for (const returned of [code, product.code]) {
    if (returned !== undefined && !matches(returned, gtin))
      throw new Error("Código diferente do solicitado.");
  }
  const name =
    clean(product.product_name_pt) ||
    clean(product.product_name) ||
    clean(product.generic_name_pt) ||
    clean(product.generic_name);
  if (!name) return null;
  // A taxonomia vai da categoria ampla à mais específica. Itens sem
  // tradução em português podem vir prefixados com "en:", "fr:", etc.
  const localized = product.categories_tags_pt
    ?.map(clean)
    .reverse()
    .find((label) => label && !/^[a-z]{2}:/i.test(label));
  if (product.product_type) source = sources[product.product_type];
  return {
    name,
    brand: clean(product.brands),
    category: localized || clean(product.categories?.split(",").pop()),
    source,
    sourceUrl: catalogLink(source, gtin),
  };
}

const upcData = z.object({
  code: z.literal("OK"),
  items: z.array(
    z.object({
      upc: z.string().nullish(),
      ean: z.string().nullish(),
      gtin: z.string().nullish(),
      title: z.string(),
      brand: z.string().nullish(),
      category: z.string().nullish(),
    }),
  ),
});
const cosmosData = z.object({
  gtin: z.union([z.number().int().nonnegative(), z.string()]),
  description: z.string(),
  brand: z.object({ name: z.string().nullish() }).nullish(),
  gpc: z.object({ description: z.string().nullish() }).nullish(),
});

const matches = (code: string, gtin: string) =>
  /^\d{1,14}$/.test(code) && code.padStart(14, "0") === gtin.padStart(14, "0");

async function requestJson(
  fetcher: Fetcher,
  url: string,
  headers?: Record<string, string>,
) {
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(3000),
    cache: "no-store",
    redirect: "error",
    headers,
  });
  if (response.status === 404) return null;
  if (response.status === 429) throw new CatalogRateLimitError();
  if (!response.ok) throw new Error("Catálogo indisponível.");
  return response.json();
}

async function lookupUpc(
  gtin: string,
  fetcher: Fetcher,
): Promise<CatalogProduct | null> {
  const data = await requestJson(
    fetcher,
    "https://api.upcitemdb.com/prod/trial/lookup?upc=" + gtin,
  );
  if (!data) return null;
  const { items } = upcData.parse(data);
  const match = items.find(
    (i) =>
      [i.upc, i.ean, i.gtin].some((c) => c && matches(c, gtin)) &&
      clean(i.title),
  );
  if (!match) return null;
  return {
    name: clean(match.title)!,
    brand: clean(match.brand),
    category: clean(match.category?.split(">").pop()),
    source: "upcitemdb",
    sourceUrl: catalogLink("upcitemdb", gtin),
  };
}

async function lookupCosmos(
  gtin: string,
  fetcher: Fetcher,
  token: string,
): Promise<CatalogProduct | null> {
  const data = await requestJson(
    fetcher,
    "https://api.cosmos.bluesoft.com.br/gtins/" + gtin + ".json",
    { "X-Cosmos-Token": token },
  );
  if (!data) return null;
  const item = cosmosData.parse(data);
  const name = clean(item.description);
  if (!matches(String(item.gtin), gtin) || !name) return null;
  return {
    name,
    brand: clean(item.brand?.name),
    category: clean(item.gpc?.description),
    source: "cosmos",
    sourceUrl: catalogLink("cosmos", gtin),
  };
}

// Cada fonte recebe somente o GTIN e seus próprios cabeçalhos. Interrompa na primeira sugestão.
export async function lookupCatalog(
  gtin: string,
  fetcher: Fetcher = fetch,
  cosmosToken?: string,
) {
  const providers = [
    () => lookupProduct(gtin, fetcher),
    () => lookupUpc(gtin, fetcher),
  ];
  if (cosmosToken)
    providers.unshift(() => lookupCosmos(gtin, fetcher, cosmosToken));
  let failure: unknown;
  for (const lookup of providers) {
    try {
      const product = await lookup();
      if (product) return product;
    } catch (error) {
      failure = error;
    }
  }
  if (failure) throw failure;
  return null;
}
