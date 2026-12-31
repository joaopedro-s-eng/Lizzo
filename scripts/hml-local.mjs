import { existsSync, mkdirSync, mkdtempSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  migrate,
  upgradeProfiles,
  flags,
  wrangler,
  workerEnvFlags,
} from "./init-hml.mjs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const run = (name) =>
  execFileSync(npm, ["run", name], {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
if (
  !existsSync("node_modules/wrangler/bin/wrangler.js") ||
  !existsSync("node_modules/@supabase/auth-js/package.json") ||
  ["api", "web", "contracts", "domain"].some(
    (name) => !existsSync("node_modules/@lizzo/" + name + "/package.json"),
  )
)
  run("install:ci");
run("build");
const path = ".wrangler/nexo-local";
if (!existsSync(path)) {
  mkdirSync(".wrangler", { recursive: true });
  const fresh = mkdtempSync(".wrangler/novo-");
  migrate(fresh);
  renameSync(fresh, path);
} else upgradeProfiles(path);
console.log("Lizzo • Homologação local • http://127.0.0.1:5194/");
console.log("Conta titular • http://127.0.0.1:5194/administracao");
console.log("Para parar, pressione Ctrl+C.");
execFileSync(
  process.execPath,
  [
    ...wrangler,
    "dev",
    ...flags(path),
    "--ip",
    "127.0.0.1",
    "--port",
    "5194",
    "--inspector-port",
    "0",
    ...(existsSync(".env.email.local")
      ? workerEnvFlags(".env.email.local")
      : []),
    "--var",
    "NEXO_HML_INIT:local-only",
  ],
  { stdio: "inherit" },
);
