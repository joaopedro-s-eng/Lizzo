import test from "node:test";
import assert from "node:assert/strict";
import { emptyRecord } from "@lizzo/domain/records/entry";
import { lineTotal } from "@lizzo/domain/sales/pricing";
import {
  lookupCode,
  productLine,
  cartError,
  addToCart,
  asCents,
  validCpf,
  canCheckout,
} from "@lizzo/domain/sales/cart";
import { config, run, open, credit } from "./fixtures.mjs";

test("venda por peso arredonda o meio centavo no item", () => {
  assert.equal(lineTotal(0.35, 1290), 452);
  assert.equal(lineTotal(0.001, 499), 0);
  assert.equal(lineTotal(1.005, 100), 101);
  const sale = run(open, "sell", {
    ...credit,
    method: "Pix",
    lines: [{ ...credit.lines[0], quantity: 0.35, price: 1290 }],
  }).find((e) => e.kind === "sales");
  assert.equal(sale.amount, 452);
});

test("Frente de caixa respeita módulo, função e direito de vender", () => {
  const s = { org: { config } };
  assert(canCheckout(s));
  assert(!canCheckout({ ...s, operator: { rights: [] } }));
  assert(
    !canCheckout({ org: { config: { ...config, disabled: ["checkout"] } } }),
  );
  assert(
    !canCheckout({ org: { config: { ...config, enabled: ["finance"] } } }),
  );
});
test("Leitura exata por SKU ou GTIN distingue variações e códigos ambíguos", () => {
  const a = {
    ...emptyRecord("stock", "Café"),
    sku: "CF-1",
    gtin: "3017620422003",
  };
  const b = { ...a, id: crypto.randomUUID(), sku: a.gtin, gtin: undefined };
  assert.deepEqual(lookupCode([a, b], " cf-1 "), [a]);
  assert.deepEqual(lookupCode([a, b], a.gtin), [a, b]);
  assert.deepEqual(
    lookupCode([a, { ...b, status: "Arquivado" }], "03017620422003"),
    [a],
  );
  assert.deepEqual(lookupCode([a], "CF"), []);
  assert.deepEqual(lookupCode([a], ""), []);
});
test("Cesta agrupa leituras sem permitir saldos negativos ou frações de unidade", () => {
  const p = {
    ...emptyRecord("stock", "Tomate"),
    quantity: 1.5,
    unit: "kg",
    amount: 1290,
  };
  const a = addToCart([], productLine(p, 0.35), p);
  const b = addToCart(a.cart, productLine(p, 1.15), p);
  assert.equal(b.cart.length, 1);
  assert.equal(b.cart[0].quantity, 1.5);
  assert.equal(lineTotal(b.cart[0].quantity, p.amount), 1935);
  for (const q of [1, -1, 0, 0.0001, NaN]) {
    const rejected = addToCart(b.cart, productLine(p, q), p);
    assert(rejected.error);
    assert.equal(rejected.cart, b.cart);
  }
  assert.match(cartError(a.cart[0], { ...p, unit: "un" }), /inteira/);
  assert.match(cartError(a.cart[0], { ...p, amount: 50 }), /preço/);
  assert.match(cartError(a.cart[0]), /indisponível/);
});
test("Valor em centavos e validação local dos dígitos do CPF", () => {
  assert.equal(asCents("12,30"), 1230);
  assert.equal(asCents("0.01"), 1);
  assert.equal(asCents("0"), 0);
  for (const invalid of ["", "1.333", "-5", "1e4"])
    assert.equal(asCents(invalid), null);
  assert(validCpf("123.456.789-09"));
  for (const invalid of ["12345678900", "00000000000", "123", "12345678909a"])
    assert(!validCpf(invalid));
});
