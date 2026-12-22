// Vinext / Workers. O build Next.js substitui este módulo no servidor.
import { env } from "cloudflare:workers";
import type { Database } from "./storage";

export const database = (): Database => ({
  prepare: (sql) => env.DB!.prepare(sql),
  batch: (items) => env.DB!.batch(items as D1PreparedStatement[]),
});
export const bucket = () => env.BUCKET!;
export const mode = () => (env as { NEXO_HML_INIT?: string }).NEXO_HML_INIT;
export const clientAddress = (r: Request) =>
  r.headers.get("cf-connecting-ip") || "loopback";
