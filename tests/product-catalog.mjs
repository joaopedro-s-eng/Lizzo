import assert from "node:assert/strict";
import { test } from "node:test";
import { findProductByGtin, normalizeGtin } from "../lib/gtin.ts";
import { CatalogRateLimitError, lookupProduct } from "../lib/product-catalog.ts";

const gtin = "3017620422003";
const reply = (product, code = gtin) =>
  Response.json({ status: "success", code, product });

test("GTIN preserva zeros, rejeita dígitos inválidos e reconhece o UPC equivalente", () => {
  for (const code of ["96385074", "036000291452", gtin, "17891910000194"])
    assert.equal(normalizeGtin(code), code);
  assert.equal(normalizeGtin("3 017620 422003"), gtin);
  for (const code of ["00000000", "ABC", "3017620422004", "1234567"])
    assert.equal(normalizeGtin(code), null);
  const item = { kind: "stock", gtin: "036000291452" };
  assert.equal(findProductByGtin([item], "0036000291452"), item);
});

test("prefere os campos em português e filtra o resultado", async () => {
  const result = await lookupProduct(gtin, async (url, options) => {
    assert.equal(new URL(url).searchParams.get("product_type"), "all");
    assert.match(options.headers["User-Agent"], /Lizzo/);
    return reply({
      product_name_pt: "  Creme  de avelã ",
      product_name: "Hazelnut spread",
      brands: "Marca",
      categories_tags_pt: ["Doces", "Cremes", "en:spreads"],
      price: 99,
    });
  });
  assert.deepEqual(result, {
    name: "Creme de avelã",
    brand: "Marca",
    category: "Cremes",
    source: "openfoodfacts",
    sourceUrl: "https://world.openfoodfacts.org/product/" + gtin,
  });
});

test("consulta produtos não alimentícios apenas nos catálogos parceiros", async () => {
  for (const source of ["openproductsfacts", "openbeautyfacts", "openpetfoodfacts"]) {
    let requests = 0;
    const result = await lookupProduct(gtin, async (url, options) => {
      assert.equal(options.redirect, "manual");
      if (++requests === 1) return Response.redirect("https://world." + source + ".org/", 302);
      assert.equal(new URL(url).hostname, "world." + source + ".org");
      return reply({ product_name: "Exemplo", categories: "A, B" });
    });
    assert.equal(requests, 2);
    assert.equal(result.source, source);
    assert.equal(result.category, "B");
  }
  await assert.rejects(lookupProduct(gtin, async () =>
    Response.redirect("https://example.invalid/", 302)));
});

test("não preenche itens ausentes, divergentes ou indisponíveis", async () => {
  const status = (code) => async () => new Response(null, { status: code });
  assert.equal(await lookupProduct(gtin, status(404)), null);
  assert.equal(await lookupProduct(gtin, async () => reply({})), null);
  await assert.rejects(lookupProduct(gtin, status(429)), CatalogRateLimitError);
  await assert.rejects(lookupProduct(gtin, status(503)));
  await assert.rejects(lookupProduct(gtin, async () =>
    reply({ product_name: "Outro" }, "96385074")));
});
