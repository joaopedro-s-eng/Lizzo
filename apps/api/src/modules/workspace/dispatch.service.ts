import type { WriteContext } from "./write-context";
import { requireThat } from "@lizzo/domain/errors";
import { z } from "zod";
import { planTransfer } from "@lizzo/domain/transfer/plan";
import { getEntries } from "../companies/companies.repository";
import { supportStatements } from "../companies/support-access.service";
import { configureCompany } from "../companies/configuration.service";
import { prepareAccess, revokeAccess } from "../companies/members.service";
import { changeLayout, changeTeam } from "../team/settings.service";
import { reviewScenario } from "../acceptance/review.service";
import { writeRows } from "./entries.repository";
import { executeOperation } from "./operation.service";
import { response } from "./responses";
import { session } from "./session.query";
import { commitOperation } from "./audit.service";

// Os serviços montam um único lote. Uma cobrança ainda pendente devolve a
// resposta do provedor antes de gravar a venda, o caixa ou a baixa de estoque.
export async function dispatch(
  context: WriteContext,
  request: Request,
  hasPixOrder: boolean,
) {
  const { id, op, user, data, config, statements } = context;

  let invite: string | undefined;

  let auditTarget = "",
    auditRegister = "";

  if (op === "layout") {
    auditTarget = await changeLayout(context);
  } else if (["protect", "seat", "register"].includes(op)) {
    auditTarget = await changeTeam(context, request);
  } else if (op === "support-grant" || op === "support-revoke") {
    requireThat(
      op === "support-revoke" || data.confirm === true,
      "Confirme a autorização temporária.",
    );
    const authorization = await supportStatements(
      id,
      op === "support-grant",
      op === "support-grant"
        ? z
            .number()
            .int()
            .positive()
            .max(2147483647)
            .optional()
            .parse(data.founderSlot)
        : undefined,
    );
    auditTarget = authorization.target;
    statements.push(...authorization.statements);
  } else if (op === "review") {
    reviewScenario(context);
  } else if (op === "configure") {
    await configureCompany(context);
  } else if (op === "import-catalog") {
    requireThat(data.confirm === true, "Confirme a empresa de destino.");
    const records = await getEntries(id, ["stock", "clients", "suppliers"]);
    const { added, changed } = planTransfer(data.packet, records, config, {
      name: user.name,
      id: user.key,
    });
    if (!changed.length) return response(await session(user, id));
    auditTarget = `${added.produtos} produtos · ${added.clientes} clientes · ${added.fornecedores} fornecedores`;
    statements.push(...writeRows(id, changed));
  } else if (op === "revoke") {
    revokeAccess(context);
  } else if (op === "invite" || op === "permissions") {
    invite = await prepareAccess(context);
  } else {
    const result = await executeOperation(context, hasPixOrder);
    if (result instanceof Response) return result;
    ({ auditTarget, auditRegister } = result);
  }

  await commitOperation(context, auditTarget, auditRegister);
  return response({ ...(await session(user, id)), invite });
}
