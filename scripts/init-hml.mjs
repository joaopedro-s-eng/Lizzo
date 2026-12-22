import { readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const wrangler = [
  "--import",
  "./scripts/sites-env.mjs",
  "./node_modules/wrangler/bin/wrangler.js",
];
export const flags = (folder) => [
  "--local",
  "--config",
  "dist/server/wrangler.json",
  "--persist-to",
  folder,
];
export function migrate(folder) {
  for (const file of readdirSync("./drizzle")
    .filter((f) => f.endsWith(".sql"))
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
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  migrate(".wrangler/state");
