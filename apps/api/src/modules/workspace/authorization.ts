import { database } from "@lizzo/api/runtime";
import { canConfigure } from "@lizzo/domain/companies/permissions";
import { requireThat } from "@lizzo/domain/errors";
import { supportAccess } from "../companies/support-access.service";
import { uuid } from "./responses";
import type { WriteContext } from "./write-context";

export async function authorizeAction({
  op,
  org,
  data,
  user,
  id,
}: Pick<WriteContext, "op" | "org" | "data" | "user" | "id">) {
  if (op === "support-grant" || op === "support-revoke")
    requireThat(
      org.manager,
      "Somente o dono da empresa pode autorizar o suporte.",
      403,
    );
  if (op === "import-catalog")
    requireThat(org.manager, "Somente o titular pode importar cadastros.", 403);
  if (op === "configure")
    requireThat(
      canConfigure(org),
      "Só o proprietário ou o suporte autorizado pode personalizar esta empresa.",
      403,
    );
  if (["review", "create"].includes(op))
    requireThat(org.founder, "Disponível somente nos modelos internos.", 403);
  if (["invite", "revoke", "permissions"].includes(op)) {
    requireThat(
      !org.demo && (org.founder || org.manager),
      "Sem permissão para gerenciar esta equipe.",
      403,
    );
    if (op !== "invite") {
      const target = await database()
        .prepare(
          `SELECT 1 FROM access WHERE company=? AND id=? AND allowed<>? AND ("user" IS NULL OR "user"<>?)`,
        )
        .bind(id, uuid.parse(data.member), supportAccess, user.key)
        .first();
      requireThat(target, "Acesso indisponível.", 403);
    }
  }
}
