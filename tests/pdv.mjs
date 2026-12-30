import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createHmac } from "node:crypto";
const { outputFiles } = buildSync({
  stdin: {
    contents:
      [
        "operations",
        "transfer",
        "billing",
        "business",
        "plans",
        "wa",
        "checkout",
        "pix",
        "thermal",
        "units",
        "pricing",
        "movements",
        "csv",
        "pos-payments",
      ]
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
  planTransfer,
  exportPacket,
  batchSize,
  pixCode,
  confirmedTransfer,
  paymentGate,
  shiftTicket,
  saleTicket,
  wholeUnit,
  unitCatalog,
  incompatibleUnitChange,
  canDiscount,
  canManageCatalog,
  quoteSale,
  promotionCatalog,
  adjustmentSchema,
  movements,
  movementTotals,
  dateInBrazil,
  csvText,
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

test("QR Pix contém chave, valor, identificador, CRC e exige crédito integral confirmado", () => {
  const key = "123e4567-e12b-12d1-a456-426655440000",
    txid = "ab12".repeat(6),
    order = { txid, amount: 4192, created: Date.now() - 1000 };
  const code = pixCode(key, "Mercado São José", "São Paulo", 4192, txid);
  assert(code.startsWith("00020126580014br.gov.bcb.pix0136" + key));
  assert(code.includes("540541.92"));
  assert(code.includes("6009Sao Paulo"));
  assert(code.includes("0524" + txid));
  assert.match(code, /6304[A-F0-9]{4}$/);
  assert.throws(() => pixCode(key, "A", "B", 0, txid));
  const item = {
    txid,
    chave: key,
    horario: new Date().toISOString(),
    endToEndId: "E" + "1".repeat(31),
    valor: "41.92",
  };
  const accept = (overrides = {}) =>
    confirmedTransfer({ pix: [{ ...item, ...overrides }] }, order, key);
  assert.equal(accept(), item.endToEndId);
  for (const wrong of [
    { valor: "41.91" },
    { txid: "outro" },
    { chave: "diferente" },
    { devolucoes: [{}] },
    { horario: "2020-01-01" },
    { endToEndId: "" },
  ])
    assert(!accept(wrong));
  assert(!confirmedTransfer({ pix: [item, item] }, order, key));
});
test("Comprovante só após pagamento integral e fechamento separa espécie de Pix", () => {
  const sale = {
    ...emptyRecord("sales", "Venda exemplo"),
    status: "Pendente",
    amount: 1000,
    remaining: 800,
    operator: "Maria",
    collections: [{ method: "Pix", amount: 200, at: Date.now() }],
  };
  assert.equal(saleTicket(config, sale), "");
  assert.equal(
    saleTicket(config, { ...sale, status: "Pago", remaining: 0 }),
    "",
  );
  const paid = {
    ...sale,
    status: "Pago",
    remaining: 0,
    collections: [
      ...sale.collections,
      { method: "Dinheiro", amount: 800, at: Date.now() },
    ],
  };
  assert.match(saleTicket(config, paid), /Consumidor final/);
  assert.match(saleTicket(config, paid), /Vendedor\(a\) Maria/);
  assert.equal(saleTicket(config, { ...paid, status: "Cancelado" }), "");
  const initial = {
    ...emptyRecord("till", "Abertura"),
    category: "Abertura",
    shiftId: "abc",
    amount: 1000,
  };
  const end = {
    ...initial,
    category: "Fechamento",
    amount: 1700,
    expected: 1800,
    shiftTotals: { Dinheiro: 800, Pix: 200 },
  };
  const str = shiftTicket(config, end, [initial, end]);
  assert.match(str, /FALTA .+1,00/);
  assert.match(str, /ENTRADAS NO CAIXA .+10,00/);
  assert(str.split("\n").every((s) => s.length <= 42));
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
test("Conta da loja consulta o banco de novo ao salvar e recusa retorno divergente", async (t) => {
  const key = "123e4567-e12b-12d1-a456-426655440000";
  const account = {
    name: "Conta de teste",
    key,
    recipient: "Teste",
    city: "Recife",
    api: "https://banco.example/v2",
    token: "teste",
  };
  const env = {
    LIZZO_ENABLE_POS_PIX: "true",
    LIZZO_PIX_ACCOUNTS: JSON.stringify({ loja: { conta: account } }),
  };
  let order;
  const db = {
    prepare: (sql) => ({
      bind: (...params) => ({
        async run() {
          assert.match(sql, /pix-order/);
          order = JSON.parse(params[2]);
        },
        async first() {
          return order && { data: JSON.stringify(order) };
        },
      }),
    }),
  };
  const sale = {
    ...emptyRecord("sales", "Teste"),
    status: "Pago",
    method: "Pix",
    amount: 4590,
  };
  const input = {
    db,
    env,
    local: false,
    company: "loja",
    config: { ...config, pixAccount: "conta" },
    op: "sell",
    request: "req",
    user: "operador",
    actor: "Caixa",
    rows: [],
    updated: [sale],
    statements: [],
  };
  const call = (pixAction, extra = {}) =>
    paymentGate({
      ...input,
      data: { entry: { method: "Pix" }, pixAction },
      ...extra,
    });
  await assert.rejects(call("generate", { company: "outra" }), /indisponível/);
  const qr = await call("generate");
  assert(!qr.demo && !qr.confirmed && qr.code.includes("45.90"));
  await assert.rejects(call("simulate"), /Simulação indisponível/);
  let amount = "45.90";
  const verify = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url.origin + url.pathname, "https://banco.example/v2/pix");
    assert.equal(url.searchParams.get("txid"), qr.txid);
    assert.equal(init.headers.Authorization, "Bearer teste");
    return Response.json({
      pix: [
        {
          chave: key,
          txid: qr.txid,
          horario: new Date().toISOString(),
          valor: amount,
          endToEndId: "E" + "2".repeat(31),
        },
      ],
    });
  });
  assert((await call("check")).confirmed);
  amount = "45.89";
  await assert.rejects(call(), /Aguardando crédito/);
  assert(!sale.collections);
  assert.equal(input.statements.length, 0);
  amount = "45.90";
  await call();
  assert.equal(verify.mock.callCount(), 3);
  assert.equal(sale.collections[0].amount, 4590);
  assert.equal(input.statements.length, 1);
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

const offer = {
  id: person.id,
  name: "Dia do cliente",
  type: "percent",
  value: 1000,
  active: true,
  cpf: true,
  start: "2026-12-01",
  end: "2026-12-30",
};
const selected = { type: "promotion", id: offer.id, cpfConfirmed: true };
test("promoções conferem datas inclusivas, produto, confirmação de CPF e limites", () => {
  const lines = [
    { ...credit.lines[0], product: person.id, quantity: 0.35, price: 1290 },
    credit.lines[0],
  ];
  const rule = { ...offer, product: person.id };
  const quote = (a = selected, p = rule, d = offer.end) =>
    quoteSale(lines, a, [p], d);
  assert.equal(quote().subtotal, 872);
  assert.equal(quote().total, 827);
  assert.equal(quote(selected, rule, offer.start).discount.amount, 45);
  assert.match(quote({ ...selected, cpfConfirmed: false }).error, /CPF/);
  assert(quote(selected, { ...rule, active: false }).error);
  assert(quote(selected, rule, "2026-12-31").error);
  assert(
    quote(selected, { ...rule, product: emptyRecord("stock", "Outro").id })
      .error,
  );
  assert(quote(selected, { ...rule, type: "fixed", value: 452 }).error);
  assert(!promotionCatalog.safeParse([offer, offer]).success);
  assert(
    !promotionCatalog.safeParse([{ ...offer, start: "2027-01-01" }]).success,
  );
  assert(!promotionCatalog.safeParse([{ ...offer, value: 10000 }]).success);
  assert(
    !adjustmentSchema.safeParse({ ...selected, cpf: "não armazenar" }).success,
  );
});

test("ajuste manual reduz o valor sem permitir preço zero, aumento ou desconto anônimo", () => {
  const lines = [{ ...credit.lines[0], product: person.id, quantity: 2 }];
  const quote = (type, value) =>
    quoteSale(
      lines,
      { type, value, product: person.id, reason: "Oferta" },
      [],
      today(),
    );
  assert.equal(quote("percent", 1250).total, 735);
  assert.equal(quote("fixed", 125).total, 715);
  assert.equal(quote("total", 725).total, 725);
  assert.equal(quote("unit", 375).total, 750);
  assert(quote("unit", 500).error);
  assert(quote("fixed", 840).error);
  assert(quote("percent", 1).error);
  for (const value of [0, 1.1, -10, 10000])
    assert(
      !adjustmentSchema.safeParse({ type: "percent", value, reason: "Oferta" })
        .success,
    );
  assert(
    !adjustmentSchema.safeParse({ type: "fixed", value: 50, reason: " " })
      .success,
  );
  assert(canDiscount({ config, manager: true }));
  const support = {
    supportUntil: Date.now() + 10000,
    config: { ...config, supportBlocked: ["stock", "discount"] },
  };
  assert(!canManageCatalog(support, "stock"));
  assert(!canManageCatalog(support, "sales"));
  assert(canManageCatalog({ config, manager: true }, "stock"));
  assert(!canDiscount({ config }, { rights: ["sell"] }));
  assert(canDiscount({ config }, { rights: ["sell", "discount"] }));
  assert(
    !canDiscount({
      config: { ...config, disabled: ["discount"] },
      manager: true,
    }),
  );
  assert(
    !canDiscount({
      config: { ...config, supportBlocked: ["discount"] },
      supportUntil: Date.now() + 10000,
    }),
  );
});

test("preço líquido é validado no servidor e usado no pagamento, caixa, comissão e comprovante", async () => {
  const employee = { ...emptyRecord("staff", "Equipe"), rate: 10 };
  const p = {
    ...emptyRecord("stock", "Café"),
    amount: 1750,
    quantity: 3,
    unit: "un",
    cost: 1130,
  };
  const rows = [...open, p, employee];
  const cfg = {
    ...config,
    enabled: [...new Set([...config.enabled, "commission"])],
    promotions: [{ ...offer, start: "", end: "" }],
  };
  const entry = {
    kind: "sales",
    method: "Dinheiro",
    lines: [productLine(p, 1)],
    amount: 1575,
    employee: employee.id,
    adjustment: selected,
  };
  const sell = (patch) =>
    transact(
      rows,
      cfg,
      "sell",
      { ...entry, ...patch },
      cfg.enabled,
      "Operador",
      main,
    );
  assert.throws(() => sell({ amount: 1 }), /total mudou/);
  assert.throws(
    () => sell({ lines: [{ ...entry.lines[0], price: 1 }] }),
    /preço mudou/,
  );
  assert.throws(
    () => sell({ adjustment: { ...selected, cpfConfirmed: false } }),
    /CPF/,
  );
  const updated = sell({});
  const sale = updated.find((e) => e.kind === "sales");
  const pay = (cashReceived) =>
    paymentGate({
      rows,
      updated,
      op: "sell",
      data: { entry, cashReceived },
      config: cfg,
      actor: "Operador",
      register: "main",
    });
  await assert.rejects(pay(1574), /cobrir/);
  await pay(1575);
  assert.equal(sale.collections[0].amount, 1575);
  assert.equal(sale.bonus, 158);
  assert.equal(sale.lines[0].price, 1750);
  assert.equal(sale.discount.amount, 175);
  for (const kind of ["finance", "till", "sales"])
    assert.equal(updated.find((e) => e.kind === kind).amount, 1575);
  assert.match(
    saleTicket(cfg, sale),
    /SUBTOTAL.*17,50[\s\S]*DESCONTO[\s\S]*15,75/,
  );
  const report = movements(updated, { from: today(), to: today() });
  assert.equal(movementTotals(report, "Financeiro").net, 1575);
  assert.equal(movementTotals(report, "Caixa").net, 1575);
  assert.equal(movementTotals(report, "Estoque").net, -1130);
});

test("extrato separa saldo de fiado, pagamento, estorno, saída e conferência do caixa", () => {
  const sale = {
    ...emptyRecord("sales", "Venda"),
    status: "Pendente",
    amount: 1000,
    remaining: 750,
    credit: true,
    collections: [
      {
        at: Date.parse("2026-12-03T01:00:00Z"),
        amount: 250,
        method: "Pix",
        actor: "Caixa",
      },
    ],
  };
  const bill = {
    ...emptyRecord("finance", "Parcela", "2026-12-02"),
    status: "Pago",
    sale: sale.id,
    amount: 250,
  };
  const due = { ...bill, id: person.id, status: "Pendente", amount: 750 };
  const expense = {
    ...emptyRecord("finance", "Compra", "2026-12-02"),
    status: "Pago",
    direction: "Saída",
    amount: 200,
  };
  const count = {
    ...emptyRecord("till", "Caixa", "2026-12-02"),
    category: "Fechamento",
    amount: 670,
  };
  const range = { from: "2026-12-02", to: "2026-12-02" };
  const ledger = movements([sale, bill, due, expense, count], range);
  assert.equal(dateInBrazil(sale.collections[0].at), range.from);
  assert.deepEqual(movementTotals(ledger, "Financeiro"), {
    income: 250,
    expense: 200,
    net: 50,
    receivable: 750,
    payable: 0,
  });
  assert.equal(movementTotals(ledger, "Caixa").net, 0);
  const refund = {
    ...sale,
    status: "Cancelado",
    collections: [
      ...sale.collections,
      {
        ...sale.collections[0],
        amount: -250,
        at: Date.parse("2026-12-04T14:00:00Z"),
      },
    ],
  };
  const refundDay = movements([refund], {
    from: "2026-12-04",
    to: "2026-12-04",
  });
  assert.equal(movementTotals(refundDay, "Financeiro").net, -250);
  assert.equal(
    movementTotals(movements([refund], range), "Financeiro").net,
    250,
  );
  assert.equal(movementTotals(movements([bill], range), "Financeiro").net, 250);
});

test("CSV protege fórmulas e mantém decimais negativos e aspas", () => {
  assert.equal(
    csvText([[" =1+1", "-2,00", 'A "B"']]),
    '\uFEFF"\' =1+1";"-2,00";"A ""B"""',
  );
});

test("fiado com desconto abre apenas o valor líquido e mantém o saldo das parcelas", () => {
  const sale = {
    ...credit,
    customer: person.id,
    amount: 400,
    adjustment: { type: "fixed", value: 20, reason: "Oferta" },
  };
  const updated = run([...open, person], "sell", sale);
  const pending = updated.find((e) => e.kind === "sales");
  assert.equal(outstanding(pending), 400);
  assert.equal(saleTicket(config, pending), "");
  const payment = run([...open, person, ...updated], "settle", {
    kind: "sales",
    id: pending.id,
    amount: 150,
    method: "Dinheiro",
  });
  const partial = payment.find((e) => e.kind === "sales");
  assert.equal(outstanding(partial), 250);
  assert.equal(partial.discount.amount, 20);
  assert.equal(saleTicket(config, partial), "");
});

const migration = {
  formato: "lizzo.cadastros.v1",
  fornecedores: [{ nome: "Distribuidora" }],
  clientes: [{ nome: "Ana", email: "ana@example.test" }],
  produtos: [
    {
      nome: "Café",
      sku: "00123",
      gtin: "036000291452",
      preco: 1.99,
      custo: 1.15,
      unidade: "kg",
      saldo: 2.125,
      fornecedor: "Distribuidora",
    },
  ],
};
const actor = { name: "Titular", id: "test" };
const catalogConfig = {
  ...config,
  enabled: ["suppliers", "clients", "stock", "expiry"],
};
test("Pacotes mantêm identificadores, centavos, vínculo e saldo, sem transportar credenciais nem IDs", () => {
  const { changed } = planTransfer(migration, [], catalogConfig, actor);
  assert.equal(changed.length, 4);
  const product = changed.find((e) => e.kind === "stock");
  assert.equal(product.operatorId, actor.id);
  assert.equal(product.amount, 199);
  assert.equal(
    product.supplier,
    changed.find((e) => e.kind === "suppliers").id,
  );
  const saved = exportPacket(
    [
      ...changed,
      { kind: "seat-session", name: "segredo" },
      { kind: "clients", status: "Arquivado", name: "segredo" },
    ],
    ["produtos", "fornecedores", "clientes"],
  );
  assert(!JSON.stringify(saved).includes("segredo"));
  assert(!JSON.stringify(saved).includes(product.id));
  assert.equal(saved.produtos[0].gtin, "036000291452");
  assert.equal(saved.produtos[0].saldo, 2.125);
  assert.equal(planTransfer(saved, changed, catalogConfig).skipped, 3);
  assert.equal(planTransfer(saved, [], catalogConfig, actor).changed.length, 4);
  assert.equal(exportPacket(changed, ["produtos"]).produtos[0].fornecedor, "");
});
test("Conflitos, valores inválidos, módulos desativados e tentativas de inserir IDs são rejeitados", () => {
  const base = migration.produtos[0];
  for (const changes of [
    { id: "x" },
    { status: "Pago" },
    { preco: 4.567 },
    { custo: -1 },
    { gtin: "00000000" },
    { unidade: "un" },
    { saldo: 1.0005 },
    { validade: "2026-02-30" },
    { fornecedor: "Inexistente" },
  ]) {
    assert.throws(
      () =>
        planTransfer(
          { ...migration, produtos: [{ ...base, ...changes }] },
          [],
          catalogConfig,
        ),
      /produtos, linha 1/,
    );
  }
  assert.throws(
    () => planTransfer(migration, [], { ...config, enabled: ["stock"] }),
    /Ative/,
  );
  const items = [base, { ...base, sku: "ABC", gtin: "0036000291452" }];
  assert.throws(
    () => planTransfer({ ...migration, produtos: items }, [], catalogConfig),
    /linha 2/,
  );
  assert.throws(
    () => planTransfer({ ...migration, contas: [] }, [], catalogConfig),
    /formato/,
  );
  assert.equal(
    planTransfer({ ...migration, produtos: [base, base] }, [], catalogConfig)
      .skipped,
    1,
  );
});
test("A prévia divide lotes depois da verificação e coloca fornecedores antes dos produtos", () => {
  const packet = {
    ...migration,
    clientes: Array.from({ length: batchSize }, (_, i) => ({
      nome: "Contato " + i,
    })),
  };
  const { batches } = planTransfer(packet, [], catalogConfig);
  assert.equal(batches.length, 2);
  assert.throws(
    () => planTransfer(packet, [], catalogConfig, actor),
    /cadastros/,
  );
  const stored = [];
  for (const part of batches)
    stored.push(...planTransfer(part, stored, catalogConfig, actor).changed);
  assert.equal(stored.length, batchSize + 3);
  assert.equal(planTransfer(packet, stored, catalogConfig).batches.length, 0);
});
