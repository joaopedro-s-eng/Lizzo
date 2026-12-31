import { createHash } from "node:crypto";
import { z } from "zod";
import { uid } from "@lizzo/domain/records/identity";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { methods } from "@lizzo/contracts/records/options";
import type { Config } from "@lizzo/contracts/companies/config";
import type { Entry, Collection } from "@lizzo/contracts/records/entry";
import { pixKey, pixCode, confirmedTransfer } from "@lizzo/domain/payments/pix";
import type { PixState } from "@lizzo/contracts/payments/pix";
import { requireThat } from "@lizzo/domain/errors";
import type {
  Database,
  Statement,
} from "../../infrastructure/database/storage";

const profile = z.object({
  name: z.string().min(1).max(60),
  key: pixKey,
  recipient: z.string().trim().min(1),
  city: z.string().trim().min(1),
  api: z
    .string()
    .url()
    .refine((v) => {
      const u = new URL(v);
      return (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        !u.search &&
        !u.hash
      );
    }),
  token: z.string().min(1),
});
type Env = Record<string, string | undefined>;
export function bankAccounts(env: Env, company: string) {
  const accounts = new Map<string, z.infer<typeof profile>>();
  if (env.LIZZO_ENABLE_POS_PIX !== "true") return accounts;
  try {
    const records = JSON.parse(env.LIZZO_PIX_ACCOUNTS || "{}")[company];
    for (const [id, v] of Object.entries(records ?? {})) {
      const p = profile.safeParse(v);
      if (p.success && /^[a-zA-Z0-9_-]{1,48}$/.test(id))
        accounts.set(id, p.data);
    }
  } catch {
    /* Em caso de configuração inválida o Pix fica indisponível. */
  }
  return accounts;
}
type Params = {
  hasPixOrder: boolean;
  db: Database;
  env: Env;
  local: boolean;
  company: string;
  config: Config;
  op: string;
  data: Record<string, unknown>;
  request: string;
  user: string;
  actor: string;
  register?: string;
  rows: Entry[];
  updated: Entry[];
  statements: Statement[];
};
const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

async function pix(
  p: Params,
  amount: number,
  collection: Collection,
): Promise<PixState | undefined> {
  const { db, company, local, config, op, user, data, request, register } = p;
  const account = bankAccounts(p.env, company).get(config.pixAccount ?? "");
  requireThat(
    local || account,
    "Pix indisponível. O titular deve configurar um banco com consulta de recebimentos.",
    409,
  );
  const binding = digest([
    company,
    op,
    user,
    register,
    amount,
    data.entry,
    local ? "local" : [config.pixAccount, account?.key, account?.api],
  ]);
  const id = "pix:" + request;
  if (data.pixAction === "generate") {
    const order = {
      txid: uid().replaceAll("-", "").slice(0, 25),
      amount,
      created: Date.now(),
      binding,
      simulated: false,
    };
    await db
      .prepare(
        "INSERT INTO entries(company,id,kind,data) VALUES(?,?,'pix-order',?) ON CONFLICT(company,id) DO NOTHING",
      )
      .bind(company, id, JSON.stringify(order))
      .run();
  }
  const record = await db
    .prepare(
      "SELECT data FROM entries WHERE company=? AND id=? AND kind='pix-order'",
    )
    .bind(company, id)
    .first<{ data: string }>();
  requireThat(
    record,
    "Gere o QR Code desta operação antes de confirmar o Pix.",
    409,
  );
  const order = JSON.parse(record.data) as {
    txid: string;
    amount: number;
    created: number;
    binding: string;
    simulated: boolean;
  };
  requireThat(
    order.binding === binding,
    "Os dados não correspondem ao Pix gerado. Confira o pagamento.",
    409,
  );
  if (data.pixAction === "simulate") {
    requireThat(local, "Simulação indisponível.", 403);
    order.simulated = true;
    await db
      .prepare(
        "UPDATE entries SET data=? WHERE company=? AND id=? AND kind='pix-order' AND data=?",
      )
      .bind(JSON.stringify(order), company, id, record.data)
      .run();
  }
  let reference = local && order.simulated ? "TESTE-" + order.txid : undefined;
  if (account && !local && data.pixAction !== "generate") {
    const url = new URL(account.api.replace(/\/+$/, "") + "/pix");
    url.searchParams.set(
      "inicio",
      new Date(order.created - 1000).toISOString(),
    );
    url.searchParams.set("fim", new Date().toISOString());
    url.searchParams.set("txid", order.txid);
    const result = await fetch(url, {
      headers: {
        Authorization: "Bearer " + account.token,
        Accept: "application/json",
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    requireThat(
      result?.ok,
      "O banco não confirmou a consulta. Verifique o extrato antes de tentar de novo.",
      502,
    );
    reference = confirmedTransfer(
      await result.json().catch(() => null),
      order,
      account.key,
    );
  }
  if (data.pixAction) {
    requireThat(
      ["generate", "check", "simulate"].includes(String(data.pixAction)),
      "Ação Pix inválida.",
    );
    return {
      txid: order.txid,
      amount,
      confirmed: !!reference,
      demo: local,
      bank: local ? "Simulador local" : account!.name,
      code: local
        ? "LIZZO-TESTE-SEM-VALOR/" + order.txid + "/" + amount
        : pixCode(
            account!.key,
            account!.recipient,
            account!.city,
            amount,
            order.txid,
          ),
    };
  }
  requireThat(
    reference,
    "Aguardando crédito do Pix no banco. A venda ainda não foi concluída.",
    409,
  );
  collection.reference = reference;
  if (local) collection.simulated = true;
  // A tabela de operações também impede que a mesma solicitação seja gravada duas vezes.
  p.statements.push(
    db
      .prepare(
        "INSERT INTO entries(company,id,kind,data) VALUES(?,?,'payment-used',?)",
      )
      .bind(
        company,
        "pix-paid:" + reference,
        JSON.stringify({ request, txid: order.txid }),
      ),
  );
}

export async function paymentGate(p: Params) {
  const { rows, updated, op, data, config, actor, register } = p;
  const sale = updated.find((r) => r.kind === "sales");
  const prior = sale && rows.find((r) => r.id === sale.id);
  if (op === "status" && sale)
    requireThat(false, "Altere o pagamento pela venda vinculada.", 409);
  if (
    !sale ||
    !["sell", "settle"].includes(op) ||
    (op === "sell" && sale.status !== "Pago")
  ) {
    requireThat(!p.hasPixOrder, "O pedido já está vinculado a um Pix.", 409);
    requireThat(!data.pixAction, "A cobrança exige um pagamento.");
    return;
  }
  const entry = data.entry as { method?: string; amount?: number };
  const method = op === "sell" || prior?.credit ? entry.method : prior?.method;
  requireThat(
    !p.hasPixOrder || method === "Pix",
    "Este pedido já está vinculado a um Pix.",
    409,
  );
  requireThat(
    method && methods.includes(method),
    "Selecione um meio de pagamento.",
  );
  const amount = prior?.credit
    ? (entry.amount ?? prior.remaining ?? prior.amount)
    : sale.amount;
  const shiftId =
    register && config.enabled.includes("finance")
      ? currentTill(rows, register).open?.id
      : undefined;
  const collection: Collection = {
    amount,
    method,
    actor,
    at: Date.now(),
    registerId: register,
    shiftId,
  };
  requireThat(
    !data.pixAction || method === "Pix",
    "Ação disponível apenas para Pix.",
  );
  if (method === "Pix") {
    const pending = await pix(p, amount, collection);
    if (pending) return pending;
  } else if (method === "Dinheiro") {
    const paid = data.cashReceived;
    requireThat(
      typeof paid === "number" &&
        Number.isSafeInteger(paid) &&
        paid >= amount &&
        paid <= 99999999999,
      "Informe o dinheiro recebido. O valor deve cobrir o pagamento.",
    );
    collection.cashReceived = paid;
    if (op === "sell") sale.cashReceived = paid;
  } else {
    const ref = z
      .string()
      .trim()
      .min(3)
      .max(64)
      .safeParse(data.paymentReference);
    requireThat(
      data.paymentConfirmed === true && ref.success,
      "Confira o recebimento e informe o código de autorização ou referência.",
    );
    collection.reference = ref.data;
  }
  // Fiados de versões anteriores guardaram as parcelas quitadas apenas no Financeiro.
  const history =
    prior?.collections ??
    (prior?.credit
      ? rows
          .filter(
            (r) =>
              r.kind === "finance" &&
              r.sale === prior.id &&
              r.status === "Pago",
          )
          .map((r) => ({
            at: r.receivedAt ?? r.created,
            amount: r.amount,
            method: r.method ?? "Recebimento anterior",
            actor: r.receivedBy ?? r.operator ?? "",
          }))
          .sort((a, b) => a.at - b.at)
      : []);
  sale.collections = [...history, collection];
}
