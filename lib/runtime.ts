// Vinext / Workers. O build Next.js substitui este módulo no servidor.
import { env, waitUntil } from "cloudflare:workers";
import type { Database } from "./storage";

export const database = (): Database => ({
  prepare: (sql) => env.DB!.prepare(sql),
  batch: (items) => env.DB!.batch(items as D1PreparedStatement[]),
});
export const bucket = () => env.BUCKET!;
export const mode = () => (env as { NEXO_HML_INIT?: string }).NEXO_HML_INIT;
export const clientAddress = (r: Request) =>
  r.headers.get("cf-connecting-ip") || "loopback";

export const deferMail = (run: () => Promise<void>) => waitUntil(run());
export const integrationSettings=()=>env as unknown as Record<string,string|undefined>;
export function serverSettings() {
  const settings = env as unknown as Record<string, string | undefined>;
  return {
    origin: settings.LIZZO_APP_URL,
    supabaseURL: settings.SUPABASE_URL,
    supabaseKey: settings.SUPABASE_PUBLISHABLE_KEY,
    from: settings.LIZZO_EMAIL_FROM,
    apiKey: settings.RESEND_API_KEY,
    local: mode() === "local-only" || mode() === "local-closed",
    testPort: settings.LIZZO_TEST_MAIL_PORT,
  };
}
