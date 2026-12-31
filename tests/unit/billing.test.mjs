import test from "node:test";
import assert from "node:assert/strict";
import { confirmedPayment } from "@lizzo/domain/billing/confirmation";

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
