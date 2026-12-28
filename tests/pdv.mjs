import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createHmac } from "node:crypto";
const { outputFiles } = buildSync({
  stdin: {
    contents:
      ["operations", "billing", "business", "plans", "wa", "checkout"]
        .map((n) => "export * from './lib/" + n + ".ts'")
        .join(";") +
      ";export {labelSchema,savedLabel,sheet,presets as labelPresets,measurePrice,labelCode} from './lib/labels.ts'",
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const {
  transact,
  lookupCode,
  productLine,
  cartError,
  addToCart,
  asCents,
  validCpf,
  canCheckout,
  lineTotal,
  outstanding,
  labelSchema,
  savedLabel,
  sheet,
  labelPresets,
  measurePrice,
  labelCode,
  emptyRecord,
  standard,
  currentTill,
  today,
  appearanceFor,
  appearanceSchema,
  initialModules,
  confirmedPayment,
  canReply,
  signed,
  incoming,
} = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
const main = { id: "main", name: "Principal" },
  other = { id: "B", name: "Balcão", cashier: "Pessoa A" };
const config = standard();
const run = (rows, op, entry, r = other) =>
  transact(rows, config, op, entry, config.enabled, "Caixa", r, "test");
const movement = (rows, category, amount, r) =>
  run(rows, "till", { kind: "finance", category, amount, notes: "Teste" }, r);
const open = [
  ...movement([], "Abertura", 2000, main),
  ...movement([], "Abertura", 1000, other),
];
const credit = {
  kind: "sales",
  method: "Fiado",
  due: today(),
  status: "Pago",
  lines: [
    { product: "", name: "Item", category: "Item", quantity: 1, price: 420 },
  ],
};
const person = emptyRecord("clients", "Cliente de teste");
test("perfis comerciais começam com módulos adequados", () => {
  assert(initialModules("Restaurante").includes("kitchen"));
  assert(!initialModules("Comércio").includes("kitchen"));
  assert(initialModules("Barbearia").includes("commission"));
  assert(!initialModules("Serviços").includes("stock"));
  assert(!initialModules("Personalizado").includes("ai"));
});
test("layout altera posição, cor e formato", () => {
  const variants = ["original", "violet", "graphite", "ocean"].map((k) =>
    appearanceSchema.parse(appearanceFor(k)),
  );
  for (const k of ["menu", "actions", "shape", "accent"])
    assert(new Set(variants.map((v) => v[k])).size >= 3);
  assert(
    !appearanceSchema.safeParse({ ...variants[0], accent: "red" }).success,
  );
});
test("sangria não usa dinheiro de outro caixa", () => {
  assert.throws(() => movement(open, "Sangria", 1001), /maior/);
  const rows = [...open, ...movement(open, "Sangria", 850)];
  assert.equal(currentTill(rows, "B").balance, 150);
  assert.equal(currentTill(rows).balance, 2000);
  assert.equal(currentTill(rows, "B").items.at(-1).cashier, "Pessoa A");
});
test("caixa fechado, abertura duplicada e motivo ausente", () => {
  assert.throws(() => movement([], "Suprimento", 100));
  assert.throws(() => movement(open, "Abertura", 1));
  assert.throws(() =>
    run(open, "till", {
      kind: "finance",
      category: "Suprimento",
      amount: 100,
      notes: " ",
    }),
  );
});
test("fiado exige cliente e vencimento", () => {
  assert.throws(() => run(open, "sell", credit), /cliente/i);
  assert.throws(
    () =>
      run([...open, person], "sell", {
        ...credit,
        customer: person.id,
        due: "2020-01-01",
      }),
    /vencimento/i,
  );
});
for (const method of ["Pix", "Dinheiro"])
  test("fiado só movimenta o caixa na baixa em espécie · " + method, () => {
    const rows = [...open, person];
    rows.push(...run(rows, "sell", { ...credit, customer: person.id }));
    const sale = rows.find((e) => e.kind === "sales"),
      bill = rows.find((e) => e.kind === "finance");
    assert.equal(sale.status, "Pendente");
    assert.equal(bill.status, "Pendente");
    assert.equal(currentTill(rows, "B").balance, 1000);
    assert.throws(() =>
      run(rows, "status", { kind: "finance", id: bill.id, status: "Pago" }),
    );
    assert.throws(() => run(rows, "settle", { kind: "sales", id: sale.id }));
    const paid = run(rows, "settle", { kind: "sales", id: sale.id, method });
    assert.equal(paid.find((e) => e.kind === "finance").method, method);
    assert.equal(
      currentTill([...rows, ...paid], "B").balance,
      method === "Pix" ? 1000 : 1420,
    );
    assert.equal(currentTill([...rows, ...paid]).balance, 2000);
    assert.throws(() =>
      run([...paid, ...rows], "settle", { kind: "sales", id: sale.id, method }),
    );
  });
test("mensalidade precisa de confirmação com valor, moeda, referência e estado corretos", () => {
  const bill = { reference: "abc", amount: 14000 };
  const ok = {
    external_reference: "abc",
    transaction_amount: 140,
    currency_id: "BRL",
    status: "approved",
    transaction_amount_refunded: 0,
  };
  assert(confirmedPayment(ok, bill));
  for (const invalid of [
    { external_reference: "def" },
    { transaction_amount: 1 },
    { status: "pending" },
    { currency_id: "USD" },
    { transaction_amount_refunded: 10 },
  ])
    assert(!confirmedPayment({ ...ok, ...invalid }, bill));
});
test("webhook valida assinatura e linha de atendimento", () => {
  const payload = {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              metadata: { phone_number_id: "321123" },
              messages: [
                {
                  id: "abc",
                  from: "5511000000000",
                  type: "text",
                  timestamp: "1730000000",
                  text: { body: "Olá" },
                },
              ],
            },
          },
        ],
      },
    ],
  };
  const raw = Buffer.from(JSON.stringify(payload)),
    signature =
      "sha256=" + createHmac("sha256", "example").update(raw).digest("hex");
  assert(signed(raw, signature, "example"));
  assert(!signed(Buffer.from("x"), signature, "example"));
  assert(!signed(raw, "", "example"));
  assert.equal(incoming(payload, "321123")[0].body, "Olá");
  assert.deepEqual(incoming(payload, "4321"), []);
});
test("janela de resposta do WhatsApp", () => {
  assert(canReply(1, 86400000));
  assert(!canReply(1, 86400001));
  assert(!canReply(0));
});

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
function scenario() {
  let rows = [...open, person];
  const apply = (op, entry) => {
    const saved = new Map(rows.map((x) => [x.id, x]));
    for (const e of run(rows, op, entry)) saved.set(e.id, e);
    rows = [...saved.values()];
  };
  apply("sell", { ...credit, customer: person.id });
  const id = rows.find((e) => e.kind === "sales").id;
  return {
    rows: () => rows,
    sale: () => rows.find((e) => e.id === id),
    bills: () => rows.filter((e) => e.sale === id && e.kind === "finance"),
    pay: (amount, method = "Dinheiro") =>
      apply("settle", { kind: "sales", id, amount, method }),
    cancel: () => apply("void", { kind: "sales", id }),
  };
}
test("baixas parciais, quitação mista e estorno movimentam só a parcela em espécie", () => {
  const x = scenario();
  for (const v of [0, -10, 0.1, 421]) assert.throws(() => x.pay(v));
  x.pay(120);
  assert.equal(x.sale().amount, 420);
  assert.equal(outstanding(x.sale()), 300);
  assert.equal(x.bills().find((e) => e.status === "Pendente").amount, 300);
  assert.equal(currentTill(x.rows(), "B").balance, 1120);
  assert.throws(() => x.pay(301));
  x.pay(300, "Pix");
  assert.equal(x.sale().method, "Misto");
  assert.equal(x.sale().status, "Pago");
  assert.equal(outstanding(x.sale()), 0);
  assert.equal(
    x.bills().reduce((v, b) => v + b.amount, 0),
    420,
  );
  assert.throws(() => x.pay(1));
  x.cancel();
  assert(x.bills().every((e) => e.status === "Cancelado"));
  assert.equal(currentTill(x.rows(), "B").balance, 1000);
  assert.equal(currentTill(x.rows()).balance, 2000);
  assert.throws(() => x.cancel());
});
test("cancelamento de fiado parcialmente recebido e saldo legado", () => {
  const x = scenario();
  assert.equal(outstanding({ ...x.sale(), remaining: undefined }), 420);
  x.pay(30);
  x.pay(40);
  x.cancel();
  assert.equal(currentTill(x.rows(), "B").balance, 1000);
  assert.equal(outstanding(x.sale()), 0);
  assert.throws(() => x.pay(350));
});
test("modelos de etiqueta validam medidas, campos, códigos, importação e paginação", () => {
  for (const m of labelPresets) {
    assert(labelSchema.safeParse(m).success);
    assert.equal(sheet(m, false).capacity, 1);
    assert(sheet(m, true).capacity > 0);
    assert(savedLabel.safeParse({ version: 1, model: m }).success);
  }
  const model = labelPresets[0];
  assert.equal(sheet(model, true).capacity, 14);
  for (const bad of [
    { width: 191 },
    { paper: "red" },
    { fields: model.fields.map((f) => ({ ...f, x: 99 })) },
    { fields: model.fields.map((f) => ({ ...f, key: "price" })) },
  ]) {
    assert(!labelSchema.safeParse({ ...model, ...bad }).success);
  }
  assert(
    !savedLabel.safeParse({
      version: 1,
      model,
      image: "https://example.invalid/a.png",
    }).success,
  );
  assert(
    !savedLabel.safeParse({
      version: 1,
      model: { ...model, background: person.id },
    }).success,
  );
  assert.equal(measurePrice(1125, 500, "ml"), "R$ 22,50 / L");
  assert.equal(measurePrice(1125, 0, "g"), "");
  assert.equal(labelCode({ id: "a", sku: "A-1" }, []).format, "CODE128");
  assert.equal(
    labelCode({ id: "a", gtin: "3017620422003" }, []).format,
    "EAN13",
  );
  assert.equal(
    labelCode({ id: "a", sku: "A-1" }, [{ id: "b", sku: "a-1" }]),
    undefined,
  );
});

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
