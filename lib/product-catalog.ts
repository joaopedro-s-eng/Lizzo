import { z } from "zod";

const sources = {
  food: "openfoodfacts",
  product: "openproductsfacts",
  beauty: "openbeautyfacts",
  petfood: "openpetfoodfacts",
} as const;
type Source = (typeof sources)[keyof typeof sources];
export type CatalogProduct = {
  name: string;
  brand?: string;
  category?: string;
  source: Source;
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
  fetcher: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<CatalogProduct | null> {
  // A consulta universal pode redirecionar uma vez para um catálogo irmão.
  // Reconstruímos a URL para nunca enviar requisições a um destino arbitrário.
  const signal = AbortSignal.timeout(8000);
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
  for (const returned of [code, product.code]) {
    if (
      returned !== undefined &&
      returned.padStart(14, "0") !== gtin.padStart(14, "0")
    )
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
    sourceUrl: `${origin(source)}/product/${gtin}`,
  };
}
