import test from "node:test";
import assert from "node:assert/strict";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { run, movement, open } from "./fixtures.mjs";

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
