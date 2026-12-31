import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { googleOptions } from "@lizzo/api/google-config";

// Diagnóstico de formato. Não envia credenciais, consulta serviços ou abre o navegador.
const worker = process.argv.includes("--worker");
const file = worker ? ".env.email.local" : ".env.lizzo.local";
const saved = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
const env = { ...saved, ...process.env };
const missing = [
  "LIZZO_APP_URL",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
].filter((name) => !env[name]);
const options = googleOptions({
  origin: env.LIZZO_APP_URL,
  supabaseURL: env.SUPABASE_URL,
  supabaseKey: env.SUPABASE_PUBLISHABLE_KEY,
  local: worker,
});
if (missing.length) {
  console.error("Faltam variáveis em " + file + " ou no ambiente do terminal.");
  console.error(missing.join(", "));
  process.exitCode = 1;
} else if (
  !options ||
  !options.key.startsWith("sb_publishable_") ||
  (worker && options.origin !== "http://127.0.0.1:5194")
) {
  console.error(
    "Confira a origem do Lizzo, a URL HTTPS do Supabase e o formato da chave publicável. Veja docs/google.md.",
  );
  process.exitCode = 1;
} else {
  console.log("Formato válido. Cadastre este retorno no Supabase Auth.");
  console.log(options.callback);
  console.log(
    "O teste é local. Não confirma provedor, chave ativa, SQL nem variáveis da Netlify.",
  );
}
