import { outstanding } from "./balance";
import { hasFeature } from "../companies/modules";
import { methods } from "@lizzo/contracts/records/options";
import { today } from "../format/dates";
import { uid } from "../records/identity";
import { requireThat } from "../errors";
import type { Transaction } from "../operations/transaction";

export function settleSale(tx: Transaction) {
  const {
    input,
    kind,
    prior,
    put,
    config,
    permissions,
    operator,
    register,
    rows,
  } = tx;
  let creditCashDelta = 0;
  requireThat(
    prior && kind === "sales" && prior.status === "Pendente",
    "A venda não está pendente.",
  );
  const bills = rows.filter((e) => e.kind === "finance" && e.sale === prior.id);
  const bill = bills.find((e) => e.status === "Pendente");
  if (bills.length || prior.credit) {
    requireThat(
      config.enabled.includes("finance") && permissions.includes("finance"),
      "Solicite a baixa a alguém com acesso ao Financeiro.",
      403,
    );
    requireThat(bill, "Não há título pendente para esta venda.", 409);
  }
  if (prior.credit) {
    const method = input.method;
    requireThat(
      method && methods.includes(method),
      "Escolha como o cliente quitou o fiado.",
    );
    const due = outstanding(prior);
    requireThat(
      bill &&
        bill.credit &&
        bill.amount === due &&
        bills
          .filter((b) => b.status === "Pago")
          .reduce((sum, b) => sum + b.amount, 0) ===
          prior.amount - due,
      "Divergência no saldo do fiado. Confira o financeiro.",
      409,
    );
    const paid = input.amount ?? due;
    requireThat(
      paid > 0 && paid <= due,
      "Informe um valor positivo até o saldo em aberto.",
    );
    const remaining = due - paid;
    const cash = method === "Dinheiro";
    if (cash) creditCashDelta = paid;
    // A soma de recebimentos e do único título aberto é sempre o valor original.
    if (remaining) put({ ...bill, amount: remaining });
    put({
      ...bill,
      ...(remaining ? { id: uid(), created: Date.now() } : {}),
      amount: paid,
      method,
      date: today(),
      status: "Pago",
      receivedAt: Date.now(),
      receivedBy: operator,
      ...(cash && hasFeature(config, "till")
        ? { registerId: register.id, registerName: register.name }
        : {}),
    });
    const mixed = bills.some((b) => b.status === "Pago" && b.method !== method);
    put({
      ...prior,
      remaining,
      status: remaining ? "Pendente" : "Pago",
      method: remaining ? "Fiado" : mixed ? "Misto" : method,
    });
  } else {
    requireThat(
      input.amount === undefined || input.amount === prior.amount,
      "Somente vendas no fiado aceitam recebimento parcial.",
    );
    if (bill)
      put({ ...bill, method: prior.method, date: today(), status: "Pago" });
    put({ ...prior, status: "Pago" });
  }
  return creditCashDelta;
}
