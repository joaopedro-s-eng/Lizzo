import { requireThat } from "@lizzo/domain/errors";
import { database } from "@lizzo/api/runtime";
import { orgs, type Context } from "./companies.repository";
import { inviteDigest } from "../auth/credentials";

export async function claimInvitation(user: Context, token: string) {
  const item = await database()
    .prepare(
      `SELECT company,id FROM access WHERE token=? AND email=? AND "user" IS NULL AND expires>?`,
    )
    .bind(inviteDigest(token), user.email, Date.now())
    .first<{ company: string; id: string }>();
  requireThat(item, "Convite expirado, inválido ou já utilizado.");
  requireThat(
    !(await orgs(user)).some((o) => o.id === item.company),
    "Você já tem acesso a esta empresa.",
  );
  // A atualização repete as condições para impedir dois aceites simultâneos.
  const claim = await database()
    .prepare(
      `UPDATE access SET "user"=?,token=NULL WHERE id=? AND token=? AND "user" IS NULL AND expires>?`,
    )
    .bind(user.key, item.id, inviteDigest(token), Date.now())
    .run();
  requireThat(claim.meta.changes, "O convite não está mais disponível.", 409);

  return item.company;
}
