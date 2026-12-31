import { database as db } from "@lizzo/api/runtime";
import { createHash, scryptSync } from "node:crypto";
import { requireThat } from "@lizzo/domain/errors";

export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");

export const inviteDigest = (token: string) => digest("invite:" + token);

export const lifetime = 8 * 60 * 60;

export function derive(secret: string, salt: string) {
  return scryptSync(secret, Buffer.from(salt, "hex"), 32, {
    N: 16384,
    r: 8,
    p: 5,
    maxmem: 32 * 1024 * 1024,
  });
}

export async function throttle(
  scope: string,
  limit: number,
  windowMs = 900000,
) {
  const now = Date.now();
  const row = await db()
    .prepare(
      `INSERT INTO login_limits(key,count,resets) VALUES(?,1,?)
 ON CONFLICT(key) DO UPDATE SET count=CASE WHEN login_limits.resets<=? THEN 1 ELSE login_limits.count+1 END, resets=CASE WHEN login_limits.resets<=? THEN excluded.resets ELSE login_limits.resets END RETURNING count`,
    )
    .bind(digest(scope), now + windowMs, now, now)
    .first<{ count: number }>();
  requireThat(
    row && row.count <= limit,
    windowMs === 60000
      ? "Limite de consultas atingido. Tente novamente em um minuto."
      : "Muitas tentativas. Tente novamente em 15 minutos.",
    429,
  );
}

// O prefixo marca a credencial provisória, sem mudar o algoritmo de derivação.
// A conta não pode emitir sessões enquanto o prefixo existir.
export function passwordBytes(hash: string) {
  return Buffer.from(hash.replace(/^initial:/, ""), "hex");
}
