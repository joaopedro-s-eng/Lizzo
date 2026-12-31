import { database } from "@lizzo/api/runtime";
import { requireThat } from "@lizzo/domain/errors";
import type { WriteContext } from "./write-context";
import { uid } from "@lizzo/domain/records/identity";
import type { StaffLog } from "@lizzo/contracts/team/operators";
import { commit } from "./commit.repository";

export async function commitOperation(
  { data, op, org, row, user, id, requestId, statements }: WriteContext,
  auditTarget: string,
  auditRegister: string,
) {
  const affectedModule = [
    "variants",
    "receive",
    "till",
    "save",
    "sell",
    "move",
    "status",
    "archive",
    "settle",
    "void",
  ].includes(op)
    ? (data.entry as { kind: string }).kind
    : null;
  // A autorização pode vencer durante uma consulta externa. Confira de novo antes do lote.
  if (org.supportUntil !== null)
    requireThat(
      org.supportUntil > Date.now(),
      "A autorização de suporte expirou.",
      403,
    );
  if (row.subscriber) {
    const event: StaffLog = {
      id: requestId,
      at: Date.now(),
      by: user.name,
      operatorId: user.operator?.id ?? user.key,
      code:
        user.operator?.code ??
        (org.manager ? "titular" : user.isOwner ? "suporte" : "convidado"),
      action: op,
      target: auditTarget || affectedModule || "",
      register: auditRegister,
    };
    statements.push(
      database()
        .prepare(
          "INSERT INTO entries(company,id,kind,data) VALUES (?,?,'staff-log',?)",
        )
        .bind(id, uid(), JSON.stringify(event)),
    );
  }
  await commit(user, row, requestId, statements, op, affectedModule);
}
