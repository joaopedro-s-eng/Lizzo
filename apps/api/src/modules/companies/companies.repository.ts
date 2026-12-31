import type { Company } from "@lizzo/contracts/workspace/session";
import type { Entry } from "@lizzo/contracts/records/entry";
import type { requireLogin } from "../auth/session.service";
import { requireThat } from "@lizzo/domain/errors";
import { database } from "@lizzo/api/runtime";
import { companyConfig } from "@lizzo/domain/companies/plans";
import { supportAccess } from "./support-access.service";

export type OrgRecord = {
  id: string;
  config: string;
  owner: string;
  demo_for?: string;
  created: number;
  revision: number;
  allowed: string | null;
  expires: number | null;
  subscriber: string | null;
};
export type Context = Awaited<ReturnType<typeof requireLogin>>;
// A amostra é um recurso interno sem vínculo com accounts ou access.
export const sampleId = "e3fb5b07-27f3-49f2-93e4-5d6c6cb17641";
export const studio = (user: Context) => "studio:" + user.key;
export function company(row: OrgRecord, user: Context): Company {
  const config = companyConfig(row.config, !!row.subscriber);
  // A marca padrão antiga pode estar salva em empresas anteriores à mudança.
  if (config.brand === "Nexo") config.brand = "Lizzo";
  const demo = row.id === sampleId && row.owner === "demo";
  const founder =
    user.isOwner && !row.subscriber && (demo || row.owner === studio(user));
  const manager =
    !user.operator && !user.isOwner && row.subscriber === user.key;
  const supportUntil =
    user.isOwner &&
    row.subscriber &&
    row.allowed === supportAccess &&
    row.expires &&
    row.expires > Date.now()
      ? row.expires
      : null;
  requireThat(
    row.allowed !== supportAccess || !!supportUntil,
    "Autorização de suporte indisponível.",
    403,
  );
  if (!founder && !manager && !supportUntil) {
    const allowed: string[] =
      user.operator?.modules ?? JSON.parse(row.allowed || "[]");
    if (user.operator)
      config.disabled = [
        ...new Set([
          ...(config.disabled || []),
          ...[
            "till",
            "withdraw",
            "deposit",
            "receive",
            "move",
            "variants",
            "void",
            "exports",
          ].filter((k) => !user.operator!.rights.includes(k)),
        ]),
      ];
    config.enabled = config.enabled.filter((m) => allowed.includes(m));
    if (
      !config.enabled.includes("stock") ||
      config.disabled?.includes("labels")
    )
      delete config.labelTemplates;
    if (!config.enabled.includes("stock")) delete config.units;
    if (
      !config.enabled.includes("sales") ||
      !user.operator?.rights.includes("discount")
    )
      delete config.promotions;
    config.custom = config.custom.filter((m) => config.enabled.includes(m.key));
    config.names = Object.fromEntries(
      Object.entries(config.names).filter(([k]) => config.enabled.includes(k)),
    );
  }
  return { id: row.id, config, founder, manager, supportUntil, demo };
}
export async function orgs(user: Context) {
  const { results } = await database()
    .prepare(
      `SELECT c.*,a.allowed,a.expires,sub.account AS subscriber FROM companies c
        LEFT JOIN access a ON c.id=a.company AND a."user"=?
        LEFT JOIN subscriptions sub ON sub.company=c.id
        WHERE (c.owner<>'demo' AND a."user"=? AND
          (a.allowed<>? OR (?=1 AND sub.account IS NOT NULL AND a.expires>?)))
           OR (?=1 AND sub.company IS NULL AND c.demo_for IS NULL AND
               (c.owner=? OR (c.owner='demo' AND c.id=?)))
        ORDER BY c.created`,
    )
    .bind(
      user.key,
      user.key,
      supportAccess,
      Number(user.isOwner),
      Date.now(),
      Number(user.isOwner),
      studio(user),
      sampleId,
    )
    .all<OrgRecord>();
  return user.operator
    ? results.filter((r) => r.id === user.company && r.subscriber === user.key)
    : results;
}
export async function getEntries(org: string, allowed?: string[]) {
  const kinds = allowed
    ? [
        ...allowed,
        ...(allowed.includes("stock") ? ["moves"] : []),
        ...(allowed.includes("finance") ? ["till"] : []),
      ]
    : [];
  if (allowed && !kinds.length) return [];
  const filter = allowed
    ? " AND kind IN (" + kinds.map(() => "?").join(",") + ")"
    : "";
  const rows = await database()
    .prepare(
      "SELECT data FROM entries WHERE company=? AND kind NOT IN ('chat','contact-channel','team-private','seat-session','staff-log','invoice','pix-order','payment-used')" +
        filter +
        " ORDER BY rowid DESC",
    )
    .bind(org, ...kinds)
    .all<{ data: string }>();
  return rows.results
    .map((r) => JSON.parse(r.data) as Entry)
    .sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
}
export async function getOrg(user: Context, org: string) {
  // O ID da requisição apenas seleciona uma das empresas já autorizadas pela sessão.
  // O papel SQL do servidor pode consultar várias lojas.
  const row = (await orgs(user)).find((r) => r.id === org);
  requireThat(row, "Esta empresa não está disponível para sua conta.", 403);
  return row;
}
