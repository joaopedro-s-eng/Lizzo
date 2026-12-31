import { createHmac, randomUUID } from "node:crypto";
import type { Conversion } from "@lizzo/contracts/transfer/firebird";

type Env = Record<string, string | undefined>;

function origin(value: string | undefined, local: boolean) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    return null;
  const loopback = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (
    url.protocol !== "https:" &&
    !(local && loopback && url.protocol === "http:")
  )
    return null;
  return url.origin;
}

export function firebirdSettings(env: Env, local: boolean) {
  if (env.LIZZO_FIREBIRD_ENABLED !== "true") return null;
  const app = origin(env.LIZZO_APP_URL, local);
  const service = origin(env.LIZZO_FIREBIRD_URL, local);
  const key = env.LIZZO_FIREBIRD_SECRET;
  if (
    !service ||
    !app ||
    service === app ||
    !key ||
    !/^[!-~]{32,256}$/.test(key)
  )
    return null;
  return { app, service, key };
}

// A autorização só vale para estes bytes e esta ação. A sessão e os IDs da loja
// ficam no Lizzo. O conversor recebe apenas a seleção autorizada e um nonce.
export function grant(
  settings: NonNullable<ReturnType<typeof firebirdSettings>>,
  input: Conversion,
) {
  const { app, key, service } = settings;
  const { action, sections, sha256, size } = input;
  const payload = Buffer.from(
    JSON.stringify({
      v: 1,
      origin: app,
      action,
      sections,
      sha256,
      size,
      nonce: randomUUID(),
      exp: Math.floor(Date.now() / 1000) + 120,
    }),
  ).toString("base64url");
  const proof = createHmac("sha256", key).update(payload).digest("base64url");
  return { endpoint: service + "/v1/" + action, ticket: payload + "." + proof };
}
