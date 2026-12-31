import { emailField } from "@lizzo/contracts/auth/email";
import { AuthClient } from "@supabase/auth-js";
import { z } from "zod";
import { createHash } from "node:crypto";
import { serverSettings } from "@lizzo/api/runtime";

import { googleOptions } from "./google-config.mjs";

export function googleConfig() {
  return googleOptions(serverSettings());
}
export type GoogleConfig = NonNullable<ReturnType<typeof googleConfig>>;
const request: typeof fetch = (url, init) =>
  fetch(url, {
    ...init,
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
  });

// Um cliente por requisição. Nenhum token de provedor vai para o localStorage ou para a sessão do Lizzo.
function client(config: GoogleConfig, storage: Map<string, string>) {
  return new AuthClient({
    url: config.api,
    headers: { apikey: config.key },
    storageKey: "lizzo-pkce",
    storage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => {
        storage.set(key, value);
      },
      removeItem: (key) => {
        storage.delete(key);
      },
    },
    fetch: request,
    flowType: "pkce",
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: true,
    skipAutoInitialize: true,
  });
}
export async function beginGoogle(config: GoogleConfig) {
  const storage = new Map<string, string>();
  const auth = client(config, storage);
  const { data, error } = await auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: config.callback,
      scopes: "openid email profile",
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) throw Error("OAuth indisponível");
  const url = new URL(data.url);
  if (
    url.searchParams.get("code_challenge_method")?.toLowerCase() !== "s256" ||
    !url.searchParams.get("code_challenge") ||
    !storage.size ||
    [...storage.keys()].some((key) => !key.endsWith("-code-verifier"))
  )
    throw Error("PKCE indisponível");
  const state = Buffer.from(JSON.stringify([...storage])).toString("base64url");
  if (state.length > 3200) throw Error("Estado inválido");
  return { state, url: url.href };
}

export class InvalidIdentity extends Error {}
export async function finishGoogle(
  config: GoogleConfig,
  state: string,
  code: string,
) {
  const storage = new Map<string, string>(
    JSON.parse(Buffer.from(state, "base64url").toString("utf8")),
  );
  const auth = client(config, storage);
  const { data, error } = await auth.exchangeCodeForSession(code);
  if (error || !data.session) throw Error("Código recusado");
  const session = data.session;
  try {
    const token = session.provider_token;
    if (!token) throw new InvalidIdentity();
    const [validated, response] = await Promise.all([
      auth.getUser(session.access_token),
      request(config.info, { headers: { Authorization: "Bearer " + token } }),
    ]);
    if (!response.ok || validated.error || !validated.data.user)
      throw new InvalidIdentity();
    const info = z
      .object({
        sub: z.string().min(1).max(255),
        email: emailField,
        email_verified: z.literal(true),
        name: z.string().optional(),
      })
      .safeParse(await response.json());
    if (!info.success) throw new InvalidIdentity();
    const { sub, email, name } = info.data;
    const user = validated.data.user;
    const google = user.identities?.find(
      (item) =>
        item.provider === "google" &&
        item.user_id === user.id &&
        item.identity_data?.sub === sub,
    );
    if (
      !user.id ||
      user.id !== session.user.id ||
      !user.email_confirmed_at ||
      user.email?.trim().toLowerCase() !== email ||
      !google ||
      google.identity_data?.email?.toLowerCase() !== email
    )
      throw new InvalidIdentity();
    // Identidade estável do provedor, projeto e usuário Supabase. Nunca autorizar com user_metadata.
    const identity = createHash("sha256")
      .update(JSON.stringify([config.api, user.id, "google", sub]))
      .digest("hex");
    return {
      identity,
      email,
      name: name?.trim().slice(0, 100) || "Usuário Lizzo",
    };
  } finally {
    // Só a sessão intermediária desta tentativa. Não desconecta outros aparelhos.
    await auth.signOut({ scope: "local" }).catch(() => undefined);
    storage.clear();
  }
}
