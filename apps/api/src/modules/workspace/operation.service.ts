import { paymentGate } from "../payments/payment-gate.service";
import { database, mode, integrationSettings } from "@lizzo/api/runtime";
import { readTeam, registersFor } from "../team/team.service";
import { formatMoney } from "@lizzo/domain/format/money";
import { canDiscount, supportCan } from "@lizzo/domain/companies/permissions";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { BusinessError, requireThat } from "@lizzo/domain/errors";
import { transact } from "@lizzo/domain/operations/transact";
import { getEntries } from "../companies/companies.repository";
import { response } from "./responses";
import { writeRows } from "./entries.repository";
import type { WriteContext } from "./write-context";

export async function executeOperation(
  { id, user, row, config, org, op, requestId, data, statements }: WriteContext,
  hasPixOrder: boolean,
) {
  let auditTarget = "",
    auditRegister = "";
  const records = await getEntries(id);
  const team = await readTeam(id);
  if (
    op === "archive" &&
    team.people.some(
      (p) =>
        p.active &&
        p.employee &&
        p.employee === (data.entry as { id?: string })?.id,
    )
  )
    throw new BusinessError(
      "Desative ou desvincule o acesso antes de arquivar esta pessoa.",
      409,
    );
  const assigned = registersFor(
    team,
    user.operator,
    org.manager || org.founder || !!org.supportUntil,
  );
  if (op === "status" && user.operator) {
    const target = records.find(
      (e) =>
        e.kind === "finance" && e.id === (data.entry as { id?: string }).id,
    );
    if (target?.sale)
      requireThat(
        user.operator.modules.includes("sales") &&
          user.operator.rights.includes(
            target.status === "Pago" ? "void" : "settle",
          ),
        "Sem permissão para alterar o pagamento da venda.",
        403,
      );
  }
  const register = assigned.find(
    (r) =>
      r.id ===
      (data.registerId ?? (assigned.length === 1 ? assigned[0].id : undefined)),
  );
  if ((data.entry as { adjustment?: unknown })?.adjustment !== undefined)
    requireThat(
      op === "sell" && canDiscount(org, user.operator),
      "Seu perfil não pode conceder descontos.",
      403,
    );
  if (op === "sell" && data.checkout === true)
    requireThat(
      hasFeature(config, "checkout"),
      "Frente de caixa desativada.",
      403,
    );
  if (
    op === "till" ||
    (op === "sell" &&
      config.enabled.includes("finance") &&
      hasFeature(config, "till"))
  ) {
    requireThat(register, "Escolha um caixa atribuído ao seu perfil.", 403);
    if ((team.registers.length > 1 || data.checkout === true) && op === "sell")
      requireThat(
        currentTill(records, register.id).open,
        "Abra o caixa selecionado antes de vender.",
        409,
      );
  }
  if (
    team.registers.length > 1 &&
    config.enabled.includes("finance") &&
    hasFeature(config, "till") &&
    !register &&
    ["void", "status", "settle"].includes(op)
  ) {
    const origin = records.find(
      (e) => e.id === (data.entry as { id?: string })?.id,
    );
    if (
      origin &&
      (origin.kind === "sales" || origin.sale) &&
      (origin.method === "Dinheiro" ||
        (origin.credit &&
          ((op === "settle" &&
            (data.entry as { method?: string }).method === "Dinheiro") ||
            (op === "void" &&
              records.some(
                (e) =>
                  e.kind === "finance" &&
                  e.sale === origin.id &&
                  e.status === "Pago" &&
                  e.method === "Dinheiro",
              )))))
    )
      requireThat(false, "Escolha um caixa autorizado.", 403);
  }
  const updated = transact(
    records,
    config,
    op,
    data.entry,
    org.config.enabled,
    user.name,
    register,
    user.operator?.id ?? user.key,
  );
  const cash = updated.find((e) => e.kind === "till");
  if (cash)
    requireThat(
      register && (!user.operator || user.operator.rights.includes("till")),
      "Caixa não autorizado.",
      403,
    );
  const primary =
    updated.find((e) => e.kind === (data.entry as { kind: string }).kind) ??
    updated[0];
  if (op === "sell") primary.checkoutRequest = requestId;
  auditTarget = cash
    ? [
        cash.category,
        cash.name !== cash.category ? cash.name : "",
        cash.amount !== undefined
          ? (cash.amount / 100).toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })
          : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : primary?.name || "";
  if (op === "sell" && primary.discount)
    auditTarget +=
      " · Desconto " +
      formatMoney(primary.discount.amount) +
      " · " +
      primary.discount.label;
  if (cash || op === "sell") auditRegister = register?.name ?? "";
  if (org.supportUntil) {
    const scopes = updated.map((e) =>
      e.kind === "moves"
        ? "stock"
        : e.kind.startsWith("mod-")
          ? "custom"
          : e.kind,
    );
    if (op === "void") scopes.push("void");
    requireThat(
      scopes.every((scope) => supportCan(org, scope)),
      "O cliente não autorizou esta operação de suporte ou um de seus lançamentos vinculados.",
      403,
    );
  }
  if (!row.subscriber && mode() !== "local-only") delete config.pixAccount;
  const payment = await paymentGate({
    hasPixOrder,
    db: database(),
    env: integrationSettings(),
    local: mode() === "local-only",
    company: id,
    config,
    op,
    data,
    request: requestId,
    user: user.operator?.id ?? user.key,
    actor: user.name,
    register: register?.id,
    rows: records,
    updated,
    statements,
  });
  if (payment) return response(payment);
  statements.push(...writeRows(id, updated));
  return { auditTarget, auditRegister };
}
