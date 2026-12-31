import { database, mode } from "@lizzo/api/runtime";
import type {
  Platform,
  DirectoryCompany,
} from "@lizzo/contracts/workspace/session";
import { standard } from "@lizzo/domain/companies/modules";
import { requireThat } from "@lizzo/domain/errors";
import {
  type Context,
  company,
  orgs,
  sampleId,
} from "../companies/companies.repository";

// Diretório comercial restrito aos fundadores. Não consulta entradas, fotos, equipe ou e-mails.
export async function platform(user: Context): Promise<Platform> {
  requireThat(user.isOwner, "Acesso restrito.", 403);
  const authorized = await orgs(user);
  const rows = authorized.filter((row) => row.owner !== "demo");
  const sample = authorized.find(
    (row) => row.id === sampleId && row.owner === "demo",
  );
  const example = sample ? company(sample, user).config : standard();
  const column = (key: "name" | "sector") =>
    mode() === "postgres"
      ? `c.config::jsonb->>'${key}'`
      : `json_extract(c.config,'$.${key}')`;
  const { results } = await database()
    .prepare(
      `SELECT
    c.id,${column("name")} AS name,${column("sector")} AS sector,
    coalesce(s.created,c.created) AS created,
    CASE WHEN a.id IS NULL THEN 'review' ELSE 'client' END AS kind,
    a.name AS contact, a.representation, s.amount, s.state
    FROM companies c
    LEFT JOIN subscriptions s ON s.company=c.id
    LEFT JOIN accounts a ON s.account=a.id AND a.id<>?
    WHERE c.demo_for IS NULL AND c.owner NOT IN ('demo','archived-demo') AND
      (s.company IS NOT NULL OR c.owner='platform' OR c.owner=?)
    ORDER BY CASE WHEN a.id IS NULL THEN 1 ELSE 0 END, coalesce(s.created,c.created) DESC,c.id`,
    )
    .bind(user.key, user.key)
    .all<DirectoryCompany>();
  // Uma amostra sem assinatura não cria empresa no banco durante o login.
  const directory: DirectoryCompany[] = [
    ...results,
    {
      id: sampleId,
      name: example.name,
      sector: example.sector,
      created: sample?.created ?? null,
      kind: "internal",
      contact: null,
      representation: null,
      amount: null,
      state: null,
    },
  ];
  return {
    platform: true,
    user: user.name,
    representation: user.representation,
    subscriptions: results.filter((row) => row.kind === "client").length,
    directory,
    spaces: rows.map((row) => {
      const { config, founder, supportUntil } = company(row, user);
      return {
        id: row.id,
        name: config.name,
        sector: config.sector,
        internal: founder,
        supportUntil,
      };
    }),
  };
}
