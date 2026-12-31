import { emailField } from "@lizzo/contracts/auth/email";
import { database } from "@lizzo/api/runtime";
import { z } from "zod";
import { inviteDigest } from "../auth/credentials";
import { uid } from "@lizzo/domain/records/identity";
import { title } from "@lizzo/contracts/companies/config";
import { requireThat } from "@lizzo/domain/errors";
import { supportAccess } from "./support-access.service";
import { uuid } from "../workspace/responses";
import type { WriteContext } from "../workspace/write-context";

export async function prepareAccess({
  id,
  op,
  org,
  data,
  user,
  statements,
}: WriteContext) {
  let invite: string | undefined;
  const allowed = z.array(title).max(70).parse(data.allowed);
  requireThat(
    allowed.every((k) => org.config.enabled.includes(k)),
    "Escolha módulos ativos.",
  );
  if (op === "invite") {
    requireThat(allowed.length > 0, "Escolha ao menos um módulo.");
    requireThat(
      emailField.parse(data.email) !== user.email,
      "Sua conta já tem acesso.",
    );
    // A autorização temporária vencida não deve ocupar o vínculo único.
    statements.push(
      database()
        .prepare(
          "DELETE FROM access WHERE company=? AND allowed=? AND expires<=?",
        )
        .bind(id, supportAccess, Date.now()),
    );
    invite = uid();
    statements.push(
      database()
        .prepare(
          "INSERT INTO access (id,company,label,allowed,token,expires,email) VALUES (?,?,?,?,?,?,?)",
        )
        .bind(
          uid(),
          id,
          title.parse(data.name),
          JSON.stringify(allowed),
          inviteDigest(invite),
          Date.now() + 86400000,
          emailField.parse(data.email),
        ),
    );
  } else
    statements.push(
      database()
        .prepare("UPDATE access SET allowed=? WHERE company=? AND id=?")
        .bind(JSON.stringify(allowed), id, uuid.parse(data.member)),
    );
  return invite;
}

export function revokeAccess({ id, data, statements }: WriteContext) {
  statements.push(
    database()
      .prepare("DELETE FROM access WHERE company=? AND id=?")
      .bind(id, uuid.parse(data.member)),
  );
}
