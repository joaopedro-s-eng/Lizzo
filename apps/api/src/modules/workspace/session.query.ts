import { bankAccounts } from "../payments/payment-gate.service";
import { firebirdSettings } from "../../infrastructure/firebird/tickets";
import {
  database,
  mode,
  integrationSettings,
  serverSettings,
} from "@lizzo/api/runtime";
import { readTeam, publicSeat, registersFor } from "../team/team.service";
import type { StaffLog } from "@lizzo/contracts/team/operators";
import type { Config } from "@lizzo/contracts/companies/config";
import type { Entry } from "@lizzo/contracts/records/entry";
import type { Session } from "@lizzo/contracts/workspace/session";
import type { AuditEvent, Review } from "@lizzo/contracts/acceptance/scenarios";
import { requireThat } from "@lizzo/domain/errors";
import {
  supportAccess,
  supportInfo,
} from "../companies/support-access.service";
import {
  type Context,
  company,
  orgs,
  getEntries,
} from "../companies/companies.repository";
import { NoCompany } from "./responses";

// A projeção também retira referências indiretas a módulos ocultos.
// Os registros são cópias lidas para esta resposta, sem alterar os originais.
function visible(entries: Entry[], c: Config) {
  return entries
    .filter((e) =>
      c.enabled.includes(
        e.kind === "moves" ? "stock" : e.kind === "till" ? "finance" : e.kind,
      ),
    )
    .map((e) => {
      if (!c.enabled.includes("commission")) {
        delete e.bonus;
        delete e.rate;
      }
      if (!c.enabled.includes("expiry")) {
        delete e.expiry;
        delete e.lot;
      }
      if (!c.enabled.includes("staff")) delete e.employee;
      if (!c.enabled.includes("clients")) {
        delete e.customer;
        delete e.buyer;
      }
      if (!c.enabled.includes("suppliers")) delete e.supplier;
      return e;
    });
}

export async function session(
  user: Context,
  requested?: string,
  preferred?: string | null,
): Promise<Session> {
  const choices = await orgs(user);
  requireThat(
    requested || !user.isOwner,
    "Escolha um ambiente explicitamente.",
    403,
  );
  if (!requested && !choices.length)
    throw new NoCompany("Sua conta ainda não tem uma empresa vinculada.", 403);
  const row = requested
    ? choices.find((o) => o.id === requested)
    : (choices.find((o) => o.id === preferred) ?? choices[0]);
  requireThat(
    row,
    "Empresa indisponível. Volte para a lista de empresas.",
    403,
  );
  const active = company(row, user);
  const team = await readTeam(row.id);
  const registers = registersFor(
    team,
    user.operator,
    active.manager || active.founder || !!active.supportUntil,
  );
  const entries = visible(
    await getEntries(row.id, active.config.enabled),
    active.config,
  );
  const members =
    (active.founder && !active.demo) || active.manager
      ? (
          await database()
            .prepare(
              `SELECT m.id,coalesce(a.name,m.label) AS label,m.allowed,m."user" IS NOT NULL AS active,m.expires
              FROM access m LEFT JOIN accounts a ON a.id=m."user"
              WHERE m.company=? AND m.allowed<>? AND (m."user" IS NULL OR m."user"<>?)`,
            )
            .bind(row.id, supportAccess, user.key)
            .all<{
              id: string;
              label: string;
              allowed: string;
              active: number;
              expires: number;
            }>()
        ).results.map((m) => ({
          ...m,
          allowed: JSON.parse(m.allowed),
          active: !!m.active,
        }))
      : [];
  const evidence = active.founder
    ? {
        reviews: (
          await database()
            .prepare(
              `SELECT check_id AS "checkId",result,note,updated FROM acceptance WHERE company=?`,
            )
            .bind(row.id)
            .all<Review>()
        ).results,
        events: (
          await database()
            .prepare(
              "SELECT revision, action, module, created, CASE WHEN author=? THEN 'Fundador' ELSE 'Colaborador' END AS role FROM operations WHERE company=? ORDER BY revision DESC LIMIT 15",
            )
            .bind(user.key, row.id)
            .all<AuditEvent>()
        ).results,
      }
    : undefined;
  const banks = bankAccounts(integrationSettings(), row.id);
  return {
    pixOptions: active.manager
      ? [...banks].map(([id, b]) => ({ id, name: b.name }))
      : undefined,
    pixMode:
      mode() === "local-only"
        ? "test"
        : row.subscriber && banks.has(active.config.pixAccount ?? "")
          ? "bank"
          : "off",
    evidence,
    operator: user.operator,
    seats:
      active.manager && team.owner ? team.people.map(publicSeat) : undefined,
    registers:
      active.config.enabled.includes("finance") ||
      active.config.enabled.includes("sales")
        ? registers
        : [],
    log: active.manager
      ? (
          await database()
            .prepare(
              "SELECT data FROM entries WHERE company=? AND kind='staff-log' ORDER BY rowid DESC LIMIT 150",
            )
            .bind(row.id)
            .all<{ data: string }>()
        ).results.map((r) => JSON.parse(r.data) as StaffLog)
      : undefined,
    org: active,
    platformAdmin: user.isOwner,
    representation: user.representation,
    user: user.name,
    account: user.key,
    companies: choices
      .filter((r) => r.id === row.id || (r.owner !== "demo" && !active.demo))
      .map((r) => company(r, user)),
    entries: entries.filter(
      (e) =>
        e.kind !== "till" ||
        ((!user.operator || user.operator.rights.includes("till")) &&
          registers.some((r) => r.id === (e.registerId || "main"))),
    ),
    members,
    support: active.manager ? await supportInfo(row.id) : undefined,
    revision: row.revision,
    hasAI: false,
    firebirdOrigin: active.manager
      ? firebirdSettings(integrationSettings(), serverSettings().local)?.service
      : undefined,
  };
}
