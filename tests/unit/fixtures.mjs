import { transact } from "@lizzo/domain/operations/transact";
import { today } from "@lizzo/domain/format/dates";
import { emptyRecord } from "@lizzo/domain/records/entry";
import { standard } from "@lizzo/domain/companies/modules";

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
export { main, other, config, run, movement, open, credit, person, scenario };
