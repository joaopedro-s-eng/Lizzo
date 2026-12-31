import test from "node:test";
import assert from "node:assert/strict";
import { emptyRecord } from "@lizzo/domain/records/entry";
import { pixCode, confirmedTransfer } from "@lizzo/domain/payments/pix";
import { paymentGate } from "../../apps/api/src/modules/payments/payment-gate.service.ts";
import { shiftTicket, saleTicket } from "@lizzo/domain/sales/receipts";
import { config } from "./fixtures.mjs";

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
