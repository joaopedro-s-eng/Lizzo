// Servidor Next.js. SQL fixo da aplicação, valores vinculados pelo driver pg.
import { after } from "next/server";
import type { PoolClient } from "pg";
import { getPool } from "../scripts/postgres.mjs";
import type { Database, Statement } from "./storage";

export const mode = () => "postgres";
export const clientAddress = (r: Request) =>
  r.headers.get("x-nf-client-connection-ip") || "local";

type Value = string | number | null;
class Query implements Statement {
  constructor(
    readonly text: string,
    readonly values: Value[] = [],
  ) {}
  bind(...values: Value[]) {
    return new Query(this.text, values);
  }
  async execute(client: PoolClient) {
    let index = 0;
    const sql = this.text.replace(/\?/g, () => "$" + ++index);
    if (this.values.length !== index)
      throw new Error("Parâmetros SQL inválidos.");
    // Sem nome de prepared statement para o pooler em modo transaction.
    const { rows, rowCount } = await client.query(sql, this.values);
    // Os únicos bigint retornados ao cliente são timestamps em milissegundos.
    for (const row of rows) {
      for (const field of ["created", "updated", "expires"]) {
        if (typeof row[field] === "string") row[field] = Number(row[field]);
      }
    }
    return { results: rows, meta: { changes: rowCount ?? 0 } };
  }
  async first<T = Record<string, unknown>>(): Promise<T | null> {
    return (await this.all<T>()).results[0] ?? null;
  }
  async all<T = Record<string, unknown>>(): Promise<{ results: T[] }> {
    const [result] = await batch([this]);
    return { results: result.results as T[] };
  }
  async run() {
    return (await batch([this]))[0];
  }
}

async function batch(
  items: Statement[],
): Promise<Awaited<ReturnType<Query["execute"]>>[]> {
  const client: PoolClient = await getPool().connect();
  let broken = false;
  try {
    await client.query("BEGIN; SET LOCAL search_path = pg_catalog, lizzo_app");
    const results = [];
    for (const item of items) {
      if (!(item instanceof Query)) throw new Error("Comando inválido.");
      results.push(await item.execute(client));
    }
    await client.query("COMMIT");
    return results;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      broken = true;
    }
    if ((error as { code?: string })?.code === "23505")
      throw new Error("UNIQUE constraint");
    throw error;
  } finally {
    client.release(broken);
  }
}
const db: Database = { prepare: (text) => new Query(text), batch };
export const database = () => db;

// Imagens pequenas da homologação permanecem privadas no mesmo banco.
export const bucket = () => ({
  async get(key: string) {
    const [company, id] = key.split("/");
    const result = await getPool().query(
      "SELECT content, mime FROM lizzo_app.images WHERE company=$1 AND id=$2",
      [company, id],
    );
    const file = result.rows[0];
    return file
      ? {
          body: new Uint8Array(file.content),
          httpMetadata: { contentType: String(file.mime) },
        }
      : null;
  },
  async put(
    key: string,
    file: ArrayBuffer,
    options: { httpMetadata: { contentType: string } },
  ) {
    const [company, id] = key.split("/");
    await getPool().query(
      "INSERT INTO lizzo_app.images(company,id,content,mime) VALUES($1,$2,$3,$4)",
      [company, id, Buffer.from(file), options.httpMetadata.contentType],
    );
  },
});

export const deferMail = (run: () => Promise<void>) => after(run);
export const integrationSettings=()=>process.env as Record<string,string|undefined>;
export function serverSettings() {
  return {
    origin: process.env.LIZZO_APP_URL,
    supabaseURL: process.env.SUPABASE_URL,
    supabaseKey: process.env.SUPABASE_PUBLISHABLE_KEY,
    from: process.env.LIZZO_EMAIL_FROM,
    apiKey: process.env.RESEND_API_KEY,
    local:
      !process.env.NETLIFY &&
      ["127.0.0.1", "localhost"].includes(getPool().options.host ?? ""),
    testPort: process.env.LIZZO_TEST_MAIL_PORT,
  };
}
