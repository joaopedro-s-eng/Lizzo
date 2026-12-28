import { readdirSync, cpSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const wrangler = [
  "--import",
  "./scripts/sites-env.mjs",
  "./node_modules/wrangler/bin/wrangler.js",
];
// O Wrangler interpreta caminhos relativos a partir de dist/server/wrangler.json.
export const workerEnvFlags = (file) => ["--env-file", resolve(file)];
export const flags = (folder) => [
  "--local",
  "--config",
  "dist/server/wrangler.json",
  "--persist-to",
  folder,
];
// Atualiza somente a base local de homologação. Nunca reaplica as migrações iniciais.
export function upgradeProfiles(folder) {
  const query = (...args) =>
    execFileSync(
      process.execPath,
      [...wrangler, "d1", "execute", "DB", ...flags(folder), "--json", ...args],
      { encoding: "utf8" },
    );
  const columns = JSON.parse(
    query("--command", "PRAGMA table_info(accounts)"),
  )[0].results;
  if (!columns.length)
    throw Error(
      "A base local não contém as contas. Confira o backup antes de prosseguir.",
    );
  const names = new Set(columns.map((c) => c.name));
  const upgrades = [
    {
      file: "0004_perfis",
      fields: [
        "representation",
        "profile_ticket",
        "proposed_name",
        "proposed_role",
        "profile_expires",
        "profile_state",
        "profile_updated",
        "profile_actor",
      ],
    },
    { file: "0005_recuperacao", fields: ["reset_digest", "reset_expires"] },
  ];
  const oauthTable = JSON.parse(
    query("--command", "PRAGMA table_info(oauth_requests)"),
  )[0].results;
  if (
    oauthTable.length &&
    !["digest", "binding", "destination", "link_session", "expires"].every(
      (field) => oauthTable.some((column) => column.name === field),
    )
  )
    throw Error(
      "Migração de login Google incompleta. Confira o backup antes de prosseguir.",
    );
  if (oauthTable.length) names.add("oauth_requests");
  upgrades.push({
    file: "0006_google",
    fields: ["google_identity", "oauth_requests"],
  });
  if(JSON.parse(query("--command","PRAGMA table_info(wa_inbox)"))[0].results.length)names.add("wa_inbox");
  upgrades.push({file:"0007_whatsapp",fields:["wa_inbox"]});
  upgrades.push({ file: "0008_contas_painel", fields: ["provisioned_by"] });
  const pending = upgrades.filter(({ fields }) => {
    const existing = fields.filter((field) => names.has(field));
    if (existing.length && existing.length !== fields.length)
      throw Error(
        "Migração local incompleta. Confira o backup antes de prosseguir.",
      );
    return !existing.length;
  });
  if (!pending.length) return;
  const backup = mkdtempSync(folder + "-antes-perfis-");
  cpSync(folder, backup, { recursive: true });
  console.log("Cópia local preservada em " + backup);
  for (const { file } of pending) {
    query("--file", "drizzle/" + file + ".sql");
    console.log("Atualização do banco local concluída • " + file);
  }
}
export function migrate(folder, lastVersion = Infinity) {
  for (const file of readdirSync("./drizzle")
    .filter((f) => f.endsWith(".sql") && Number(f.slice(0, 4)) <= lastVersion)
    .sort()) {
    execFileSync(
      process.execPath,
      [
        ...wrangler,
        "d1",
        "execute",
        "DB",
        ...flags(folder),
        "--file",
        "drizzle/" + file,
      ],
      { stdio: ["ignore", "pipe", "inherit"] },
    );
    console.log("Migração aplicada em banco local isolado • " + file);
  }
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  migrate(".wrangler/state");
