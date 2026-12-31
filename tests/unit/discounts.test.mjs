import test from "node:test";
import assert from "node:assert/strict";
import { transact } from "@lizzo/domain/operations/transact";
import { paymentGate } from "../../apps/api/src/modules/payments/payment-gate.service.ts";
import { saleTicket } from "@lizzo/domain/sales/receipts";
import {
  canDiscount,
  canManageCatalog,
} from "@lizzo/domain/companies/permissions";
import { quoteSale } from "@lizzo/domain/sales/pricing";
import {
  promotionCatalog,
  adjustmentSchema,
} from "@lizzo/contracts/sales/pricing";
import { movements, movementTotals } from "@lizzo/domain/reports/movements";
import { today } from "@lizzo/domain/format/dates";
import { productLine } from "@lizzo/domain/sales/cart";
import { emptyRecord } from "@lizzo/domain/records/entry";
import { main, config, credit, person, open } from "./fixtures.mjs";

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
