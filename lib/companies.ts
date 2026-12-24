import type { Company, Config, Entry } from "@/lib/business";
import type { requireLogin } from "@/lib/auth";
import { requireThat } from "@/lib/operations";
import { database } from "@/lib/runtime";

export type OrgRecord = {
  id: string;
  config: string;
  owner: string;
  demo_for?: string;
  revision: number;
  allowed: string | null;
};
export type Context = Awaited<ReturnType<typeof requireLogin>>;
export function company(row: OrgRecord, user: Context): Company {
  const config: Config = JSON.parse(row.config);
  // A marca padrão antiga pode estar salva em empresas anteriores à mudança.
  if (config.brand === "Nexo") config.brand = "Lizzo";
  const founder =
    user.isOwner && (row.owner === user.key || row.owner === "platform");
  if (!founder) {
    const allowed: string[] = JSON.parse(row.allowed || "[]");
    config.enabled = config.enabled.filter((m) => allowed.includes(m));
    config.custom = config.custom.filter((m) => config.enabled.includes(m.key));
    config.names = Object.fromEntries(
      Object.entries(config.names).filter(([k]) => config.enabled.includes(k)),
    );
  }
  return { id: row.id, config, founder, demo: !!row.demo_for };
}
export async function orgs(user: Context) {
  const { results } = await database()
    .prepare(
      `SELECT c.*,a.allowed FROM companies c LEFT JOIN access a ON c.id=a.company AND a."user"=? WHERE ((c.owner=? OR c.owner='platform') AND ?=1) OR a."user"=? ORDER BY c.created`,
    )
    .bind(user.key, user.key, Number(user.isOwner), user.key)
    .all<OrgRecord>();
  return results;
}
export async function getEntries(org: string, allowed?: string[]) {
  const kinds = allowed
    ? [...allowed, ...(allowed.includes("stock") ? ["moves"] : [])]
    : [];
  if (allowed && !kinds.length) return [];
  const filter = allowed
    ? " AND kind IN (" + kinds.map(() => "?").join(",") + ")"
    : "";
  const rows = await database()
    .prepare(
      "SELECT data FROM entries WHERE company=?" +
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
  const row = (await orgs(user)).find((r) => r.id === org);
  requireThat(row, "Esta empresa não está disponível para sua conta.", 403);
  return row;
}
