import { database } from "@/lib/runtime";
import { requireThat } from "./operations";
import { uid, type SupportInfo } from "./business";

// Reserved value outside the module key grammar. No invitation, custom module
// or ordinary permissions edit can issue a support grant.
export const supportAccess = JSON.stringify(["@lizzo-support"]);
const duration = 24 * 60 * 60 * 1000;

export async function supportInfo(company: string): Promise<SupportInfo> {
  const grant = await database()
    .prepare(
      `SELECT a.expires FROM access a JOIN stage_admin f ON f."user"=a."user"
      WHERE a.company=? AND a.allowed=? AND f.slot=1 AND a.expires>?`,
    )
    .bind(company, supportAccess, Date.now())
    .first<{ expires: number }>();
  const events = await database()
    .prepare(
      `SELECT revision,created,action,module FROM operations WHERE company=?
      AND (action IN ('support-grant','support-revoke') OR author=(SELECT "user" FROM stage_admin WHERE slot=1))
      ORDER BY revision DESC LIMIT 10`,
    )
    .bind(company)
    .all<SupportInfo["events"][number]>();
  return { expires: grant?.expires ?? null, events: events.results };
}

// The caller verifies the subscriber and commits the change and audit event
// together under the same optimistic revision as the other company writes.
export async function supportStatements(company: string, grant: boolean) {
  const db = database();
  const remove = db
    .prepare("DELETE FROM access WHERE company=? AND allowed=?")
    .bind(company, supportAccess);
  if (!grant) return [remove];
  const founder = await db
    .prepare(
      'SELECT a.id,a.email FROM accounts a JOIN stage_admin f ON f."user"=a.id WHERE f.slot=1',
    )
    .first<{ id: string; email: string }>();
  requireThat(founder, "O Lizzo ainda não tem um fundador cadastrado.", 409);
  return [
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
  ];
}
