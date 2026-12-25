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
  byMethod,
  cashStats,
  nextSeatCode,
  reserveSeatCodes,
  freeSlot,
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
  run(
    rows,
    "till",
    {
      kind: "finance",
      category,
      amount,
      reason: "Troco",
      origin: "Banco",
      destination: "Cofre",
      notes: "Teste",
    },
    r,
  );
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

const post = (rows, category, amount, extra = {}) =>
  run(rows, "till", {
    kind: "finance",
    category,
    amount,
    origin: "Banco",
    destination: "Cofre",
    reason: "Reposição",
    ...extra,
  });
const mergeChanges = (rows, changes) => [
  ...new Map([...rows, ...changes].map((e) => [e.id, e])).values(),
];
test("Pix tem saldo próprio e não altera a gaveta nem autoriza sangria", () => {
  const rows = [
    ...open,
    ...post(open, "Outras entradas", 2500, { method: "Pix" }),
  ];
  assert.throws(() => post(rows, "Sangria", 1200));
  assert.throws(() => post(rows, "Suprimento", 200, { method: "Pix" }));
  assert.throws(() =>
    post(rows, "Transporte e entregas", 2501, { method: "Pix" }),
  );
  rows.push(...post(rows, "Transporte e entregas", 1500, { method: "Pix" }));
  const till = currentTill(rows, "B");
  assert.equal(till.balance, 1000);
  assert.equal(byMethod(till.items, "Pix"), 1000);
  const stats = cashStats(till.items);
  assert.equal(stats.income, 2500);
  assert.equal(stats.out, 1500);
  assert.equal(stats.top, "Transporte e entregas");
});
test("baixa de fornecedor não duplica o financeiro e o estorno restaura a pendência", () => {
  const vendor = emptyRecord("suppliers", "Fornecedor A");
  const bill = {
    ...emptyRecord("finance", "Insumos"),
    amount: 370,
    direction: "Saída",
    status: "Pendente",
    supplier: vendor.id,
  };
  const base = [...open, vendor, bill];
  const pay = (rows) =>
    post(rows, "Pagamento de fornecedores", 370, {
      billId: bill.id,
      supplier: vendor.id,
    });
  const paid = mergeChanges(base, pay(base));
  const bills = paid.filter((e) => e.kind === "finance");
  assert.equal(bills.length, 1);
  assert.equal(bills[0].status, "Pago");
  assert.throws(() => pay(paid));
  assert.equal(currentTill(paid, "B").balance, 630);
  const reverse = (rows) =>
    post(rows, "Estorno", 1, { reversalOf: bills[0].movementId });
  const restored = mergeChanges(paid, reverse(paid));
  assert.equal(restored.find((e) => e.id === bill.id).status, "Pendente");
  assert.equal(currentTill(restored, "B").balance, 1000);
  assert.equal(cashStats(currentTill(restored, "B").items).out, 0);
  assert.throws(() => reverse(restored), /estornado/);
});
test("adiantamento, suprimento, retirada e limite individual", () => {
  const staff = emptyRecord("staff", "Pessoa");
  const cat = "Adiantamento de funcionários";
  assert.throws(() => post(open, cat, 50), /funcionário/);
  const rows = [...open, staff, ...post(open, "Suprimento", 600)];
  rows.push(
    ...post(rows, cat, 150, { employee: staff.id }),
    ...post(rows, "Sangria", 100),
  );
  const t = currentTill(rows, "B");
  assert.equal(t.balance, 1350);
  const stats = cashStats(t.items);
  assert.equal(stats.deposit, 600);
  assert.equal(stats.withdraw, 100);
  assert.equal(stats.count, 3);
  assert.throws(
    () =>
      transact(
        rows,
        config,
        "till",
        {
          kind: "finance",
          category: "Sangria",
          amount: 100,
          destination: "Banco",
          reason: "Troco",
        },
        config.enabled,
        "Caixa",
        other,
        "test",
        99,
      ),
    /limite/,
  );
});
test("agenda permite horários consecutivos ou simultâneos de profissionais diferentes e libera cancelados", () => {
  const day = today(),
    a = emptyRecord("staff", "A"),
    b = emptyRecord("staff", "B");
  const c = {
    ...config,
    enabled: [...new Set([...config.enabled, "staff", "calendar"])],
  };
  const book = (rows, employee, time) =>
    transact(
      rows,
      c,
      "save",
      {
        kind: "calendar",
        name: "Consulta",
        date: day,
        time,
        duration: 45,
        employee,
        amount: 0,
      },
      c.enabled,
      "Operador",
    );
  const rows = [a, b, ...book([a, b], a.id, "08:00")];
  const event = rows.at(-1);
  assert.equal(freeSlot(rows, day, 500, 30, a.id), false);
  assert.equal(freeSlot(rows, day, 500, 30, a.id, event.id), true);
  assert.throws(() => book(rows, a.id, "08:30"), /reservado/);
  assert.throws(() => book(rows, a.id, "23:30"), /mesmo dia/);
  book(rows, a.id, "08:45");
  book(rows, b.id, "08:00");
  book([a, b, { ...event, status: "Cancelado" }], a.id, "08:00");
});

test("códigos antigos reservados são realocados sem promover nem duplicar pessoas", () => {
  const people = [
    { name: "Ana", code: "1" },
    { name: "Bia", code: "0" },
    { name: "Caio", code: "2" },
    { name: "Dani", code: "001" },
  ];
  reserveSeatCodes(people);
  reserveSeatCodes(people);
  assert.deepEqual(
    people.map((p) => p.code),
    ["3", "4", "2", "001"],
  );
  people.push({ name: "Admin", roleId: "admin", code: "0" });
  reserveSeatCodes(people);
  assert.equal(people.at(-1).code, "0");
  assert.equal(nextSeatCode(people), "5");
});
