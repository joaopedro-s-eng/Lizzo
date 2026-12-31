import type { Statement } from "../../infrastructure/database/storage";
import { database } from "@lizzo/api/runtime";
import type { Context, OrgRecord } from "../companies/companies.repository";

export async function commit(
  user: Context,
  row: OrgRecord,
  requestId: string,
  statements: Statement[],
  action: string,
  module: string | null,
) {
  // A revisão é única por empresa. Se outro caixa gravou primeiro, o lote inteiro é revertido.
  await database().batch([
    database()
      .prepare(
        "INSERT INTO operations (company,revision,request,author,created,action,module) VALUES (?,?,?,?,?,?,?)",
      )
      .bind(
        row.id,
        row.revision + 1,
        requestId,
        user.key,
        Date.now(),
        action,
        module,
      ),
    ...statements,
    database()
      .prepare("UPDATE companies SET revision=revision+1 WHERE id=?")
      .bind(row.id),
  ]);
}
