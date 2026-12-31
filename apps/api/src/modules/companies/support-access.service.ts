import { database } from "@lizzo/api/runtime";
import { requireThat } from "@lizzo/domain/errors";
import { uid } from "@lizzo/domain/records/identity";
import type { SupportInfo } from "@lizzo/contracts/workspace/session";

// O marcador fica fora da gramática de módulos. Convites e alterações de
// permissões comuns não podem conceder suporte por acidente.
export const supportAccess = JSON.stringify(["@lizzo-support"]);
const duration = 24 * 60 * 60 * 1000;

async function supportContacts(company: string) {
  return (
    await database()
      .prepare(
        `SELECT f.slot, u.name, u.id, u.email, a.expires
       FROM stage_admin f JOIN accounts u ON u.id=f."user"
       LEFT JOIN access a ON a."user"=f."user" AND a.company=? AND a.allowed=? AND a.expires>?
       WHERE f.slot>0 AND u.hash NOT LIKE 'initial:%' ORDER BY f.slot`,
      )
      .bind(company, supportAccess, Date.now())
      .all<{
        slot: number;
        name: string;
        id: string;
        email: string;
        expires: number | null;
      }>()
  ).results;
}

export async function supportInfo(company: string): Promise<SupportInfo> {
  const contacts = await supportContacts(company);
  const grant = contacts.find((f) => f.expires !== null);
  const events = await database()
    .prepare(
      `SELECT o.revision,o.created,o.action,o.module,f.slot
       FROM operations o LEFT JOIN stage_admin f ON f."user"=o.author AND f.slot>0
       WHERE o.company=? AND (o.action IN ('support-grant','support-revoke') OR f.slot IS NOT NULL)
       ORDER BY o.revision DESC LIMIT 10`,
    )
    .bind(company)
    .all<SupportInfo["events"][number]>();
  return {
    founders: contacts.map(({ slot, name }) => ({ slot, name })),
    activeSlot: grant?.slot,
    expires: grant?.expires ?? null,
    events: events.results,
  };
}

// As permissões são por conta e empresa. Apenas o titular da empresa pode gravá-las.
export async function supportStatements(
  company: string,
  grant: boolean,
  slot?: number,
) {
  const db = database();
  const remove = db
    .prepare("DELETE FROM access WHERE company=? AND allowed=?")
    .bind(company, supportAccess);
  const contacts = await supportContacts(company);
  const previous = contacts.find((f) => f.expires !== null);
  const description = (f: (typeof contacts)[number]) =>
    "Fundador " + f.slot + " · " + f.name;
  if (!grant)
    return {
      statements: [remove],
      target: previous ? description(previous) : "",
    };
  requireThat(
    slot !== undefined || contacts.length === 1,
    "Escolha o fundador que vai atender sua empresa.",
  );
  const founder = contacts.find((f) => slot === undefined || f.slot === slot);
  requireThat(founder, "O fundador selecionado não está disponível.", 409);
  return {
    target: description(founder),
    statements: [
      remove,
      db
        .prepare(
          `DELETE FROM access WHERE company=? AND ("user"=? OR ("user" IS NULL AND email=?))`,
        )
        .bind(company, founder.id, founder.email),
      db
        .prepare(
          `INSERT INTO access(id,"user",company,label,email,allowed,expires) VALUES(?,?,?,?,?,?,?)`,
        )
        .bind(
          uid(),
          founder.id,
          company,
          "Suporte Lizzo",
          founder.email,
          supportAccess,
          Date.now() + duration,
        ),
    ],
  };
}
