import pg from "pg";
import { supabaseRoot } from "./supabase-root.mjs";

function setting(value, key) {
  let text = value?.trim() ?? "";
  if (text.startsWith(key + "=")) text = text.slice(key.length + 1).trim();
  return text.replace(/^(['"])([\s\S]*)\1$/, "$2").trim();
}

function configurationError(code) {
  return Object.assign(new Error("Confira a conexão do Lizzo no servidor."), { code });
}

// A API nunca conecta com o usuário postgres ou com TLS desativado na nuvem.
export function poolOptions(raw) {
  const value = setting(raw, "LIZZO_DATABASE_URL");
  if (!value) throw configurationError("LZ01");
  let url, user, password;
  try {
    url = new URL(value);
    user = decodeURIComponent(url.username);
    password = decodeURIComponent(url.password);
  } catch {
    throw configurationError("LZ02");
  }
  const local = ["127.0.0.1", "localhost"].includes(url.hostname);
  const shared = /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname);
  // O painel fornece postgres.REF. Com a senha do instalador use somente o papel restrito.
  if (shared && /^[a-f0-9]{64}$/.test(password))
    user = user.replace(/^postgres\./, "lizzo_server.");
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname || url.hash || url.search || !url.pathname.slice(1) ||
    !/^lizzo_server(?:\.[a-z0-9-]+)?$/.test(user) ||
    (shared && !user.includes(".")) ||
    (!local && (!password || !url.port))
  ) throw configurationError("LZ02");
  const provided = setting(process.env.LIZZO_DATABASE_CA, "LIZZO_DATABASE_CA")
    .replace(/\\r\\n|\\n|\r\n/g, "\n");
  const ca = provided || (shared ? supabaseRoot : undefined);
  if (!local && ca && (!ca.startsWith("-----BEGIN CERTIFICATE-----") ||
      !ca.endsWith("-----END CERTIFICATE-----"))) throw configurationError("LZ03");
  return {
    host: url.hostname,
    port: Number(url.port || 5432),
    database: decodeURIComponent(url.pathname.slice(1)),
    user, password,
    ssl: local ? false : { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
    max: 2,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
  };
}

let pool;
export function getPool() {
  if (!pool) {
    pool = new pg.Pool(poolOptions(process.env.LIZZO_DATABASE_URL));
    pool.on("error", () => console.error("Conexão ociosa do Lizzo encerrada."));
  }
  return pool;
}
