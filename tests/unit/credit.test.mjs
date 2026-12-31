import test from "node:test";
import assert from "node:assert/strict";
import { saleTicket } from "@lizzo/domain/sales/receipts";
import { outstanding } from "@lizzo/domain/sales/balance";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { config, run, open, credit, person, scenario } from "./fixtures.mjs";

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
