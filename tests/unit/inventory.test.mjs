import test from "node:test";
import assert from "node:assert/strict";
import { emptyRecord } from "@lizzo/domain/records/entry";
import { transact } from "@lizzo/domain/operations/transact";
import {
  wholeUnit,
  incompatibleUnitChange,
} from "@lizzo/domain/inventory/units";
import { unitCatalog } from "@lizzo/contracts/inventory/units";
import { productLine, cartError } from "@lizzo/domain/sales/cart";
import { config, run, open } from "./fixtures.mjs";

test("grade mantém o saldo original separado e movimenta só a combinação vendida", () => {
  const product = {
    ...emptyRecord("stock", "Camiseta"),
    amount: 3000,
    cost: 1000,
    unit: "un",
    quantity: 2,
    sku: "CAM-1",
    gtin: "3017620422003",
  };
  const rows = new Map([...open, product].map((e) => [e.id, e]));
  const apply = (op, entry) => {
    const changes = run([...rows.values()], op, entry);
    for (const e of changes) rows.set(e.id, e);
    return changes;
  };
  const create = (id, variants) =>
    apply("variants", { kind: "stock", id, variants });
  const [a, b] = create(product.id, ["Azul / P", "Azul / M"]);
  assert.equal(a.quantity, 0);
  assert.equal(a.parentId, product.id);
  assert.equal(a.amount, 3000);
  assert.equal(a.cost, 1000);
  assert(!a.sku && !a.gtin);
  assert.equal(rows.get(product.id).quantity, 2);
  assert.throws(() => create(product.id, ["AZUL / p"]));
  assert.throws(() => create(a.id, ["Subgrade"]));
  assert.throws(() => apply("archive", { kind: "stock", id: product.id }));
  assert.throws(() =>
    apply("save", {
      kind: "stock",
      id: a.id,
      name: a.name,
      amount: a.amount,
      unit: "kg",
    }),
  );
  assert.throws(() =>
    apply("receive", {
      kind: "moves",
      receipt: [{ product: a.id, quantity: 0.5 }],
    }),
  );
  apply("receive", {
    kind: "moves",
    receipt: [{ product: a.id, quantity: 4 }],
  });
  const line = {
    product: a.id,
    quantity: 1,
    name: a.name,
    price: a.amount,
    category: "",
  };
  const sale = apply("sell", {
    kind: "sales",
    lines: [line],
    method: "Pix",
  }).find((e) => e.kind === "sales");
  assert.equal(rows.get(a.id).quantity, 3);
  assert.equal(rows.get(b.id).quantity, 0);
  assert.equal(rows.get(product.id).quantity, 2);
  assert.throws(() =>
    apply("sell", {
      kind: "sales",
      lines: [{ ...line, quantity: 4 }],
      method: "Pix",
    }),
  );
  apply("void", { kind: "sales", id: sale.id });
  assert.equal(rows.get(a.id).quantity, 4);
  assert.equal(rows.get(product.id).quantity, 2);
  assert.equal(rows.get(b.id).quantity, 0);
});

test("Fardo e unidade não aceitam ajustes fracionários", () => {
  assert(wholeUnit("FARDO"));
  assert(!wholeUnit("kg"));
  const p = run([], "save", {
    kind: "stock",
    name: "Papel",
    quantity: 5,
    unit: "fardo",
    amount: 2500,
  }).find((e) => e.kind === "stock");
  assert.throws(
    () =>
      run([p], "move", {
        kind: "moves",
        product: p.id,
        quantity: 0.5,
        direction: "Entrada",
      }),
    /inteira/,
  );
  assert.throws(
    () =>
      run([p], "save", {
        kind: "stock",
        id: p.id,
        name: p.name,
        unit: "un",
        amount: 2500,
      }),
    /saldo/,
  );
  const sold = run([p], "sell", {
    kind: "sales",
    method: "Pix",
    lines: [productLine(p, 2)],
  }).find((e) => e.kind === "sales");
  assert.equal(sold.lines[0].unit, "fardo");
  assert.equal(sold.buyer, "Consumidor final");
  assert.equal(sold.seller, "Caixa");
});

test("unidade da empresa respeita o fracionamento no cadastro, na entrada e na venda", () => {
  const pack = { name: "Bandeja", symbol: "bdj", fractional: false };
  const units = unitCatalog.parse([pack]);
  for (const symbol of ["BDJ", "kg", "UN", "fd"])
    assert(!unitCatalog.safeParse([pack, { ...pack, symbol }]).success);
  assert(wholeUnit("BDJ", units));
  assert(!wholeUnit("BDJ"));
  const save = (rows, op, entry) =>
    transact(rows, { ...config, units }, op, entry, config.enabled);
  const input = {
    kind: "stock",
    name: "Fruta",
    amount: 1250,
    unit: "bdj",
    quantity: 2,
  };
  assert.throws(() => save([], "save", { ...input, quantity: 1.5 }), /inteiro/);
  const entries = save([], "save", input);
  const p = entries.find((e) => e.kind === "stock");
  assert.equal(entries.find((e) => e.kind === "moves").unit, "bdj");
  assert(incompatibleUnitChange(units, [], [p]));
  assert(incompatibleUnitChange(units, [{ ...pack, fractional: true }], [p]));
  assert(!incompatibleUnitChange(units, [], []));
  assert.throws(
    () =>
      save(entries, "receive", {
        kind: "moves",
        receipt: [{ product: p.id, quantity: 0.5, cost: 200 }],
      }),
    /inteira/,
  );
  const line = productLine(p, 0.5);
  assert.match(cartError(line, p, units), /inteira/);
  assert.throws(
    () => save(entries, "sell", { kind: "sales", lines: [line] }),
    /inteira/,
  );
});
