import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
import { createHmac } from "node:crypto";
const { outputFiles } = buildSync({
  stdin: {
    contents: ["operations", "billing", "business", "plans", "wa"]
      .map((n) => "export * from './lib/" + n + ".ts'")
      .join(";"),
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const {
  transact,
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
