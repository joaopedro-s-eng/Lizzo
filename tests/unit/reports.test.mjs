import test from "node:test";
import assert from "node:assert/strict";
import { emptyRecord } from "@lizzo/domain/records/entry";
import { movements, movementTotals } from "@lizzo/domain/reports/movements";
import { dateInBrazil } from "@lizzo/domain/format/dates";
import { csvText } from "@lizzo/domain/reports/csv";
import { person } from "./fixtures.mjs";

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
