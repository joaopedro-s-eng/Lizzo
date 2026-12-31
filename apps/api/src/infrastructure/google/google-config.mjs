const googleUserInfo = "https://openidconnect.googleapis.com/v1/userinfo";
const local = (u) =>
  u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname);
const root = (url) =>
  url.pathname === "/" &&
  !url.search &&
  !url.hash &&
  !url.username &&
  !url.password;
const callbackPath = "/api/auth/google/callback";
/** @param {{origin?: string, supabaseURL?: string, supabaseKey?: string, local: boolean}} settings */
export function googleOptions(settings) {
  const { origin, supabaseURL, supabaseKey, local: localServer } = settings;
  if (!origin || !supabaseURL || !supabaseKey) return null;
  try {
    const app = new URL(origin),
      supabase = new URL(supabaseURL);
    if (
      !root(app) ||
      !root(supabase) ||
      !(app.protocol === "https:" || (localServer && local(app)))
    )
      return null;
    // O simulador só existe nos ensaios com dois endpoints de loopback e uma chave fictícia.
    const mock =
      localServer &&
      local(app) &&
      local(supabase) &&
      supabase.hostname === "127.0.0.1" &&
      supabaseKey.startsWith("test-only-");
    if (
      !mock &&
      (supabase.protocol !== "https:" ||
        !/^sb_publishable_[A-Za-z0-9_-]+$/.test(supabaseKey))
    )
      return null;
    return {
      origin: app.origin,
      callback: app.origin + callbackPath,
      api: supabase.origin + "/auth/v1",
      key: supabaseKey,
      info: mock ? supabase.origin + "/userinfo" : googleUserInfo,
      secure: app.protocol === "https:",
    };
  } catch {
    return null;
  }
}
