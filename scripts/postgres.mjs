import pg from "pg";

// Só o servidor abre conexões. Não repasse parâmetros da URL que alterem TLS.
export function poolOptions(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Configure LIZZO_DATABASE_URL no servidor.");
  }
  const local = ["127.0.0.1", "localhost"].includes(url.hostname);
  const user = decodeURIComponent(url.username);
  const password = decodeURIComponent(url.password);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !url.hostname || url.hash || url.search || !url.pathname.slice(1) ||
    !/^lizzo_server(?:\.[a-z0-9-]+)?$/.test(user) ||
    (!local && (!password || !url.port))
  ) throw new Error("Use a URI do servidor Lizzo sem parâmetros adicionais.");
  const ca = process.env.LIZZO_DATABASE_CA?.replace(/\\n/g, "\n");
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
