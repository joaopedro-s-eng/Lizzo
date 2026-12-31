import { useEffect } from "react";
import type {
  Session,
  AccessSnapshot,
} from "@lizzo/contracts/workspace/session";

// A aba acompanha expiração e revogação. Cada chamada ainda precisa de autorização na API.
export function useAccessMonitor(s: Session | undefined) {
  useEffect(() => {
    if (!s) return;
    const active = s;
    let cancelled = false;
    let inFlight = false;
    let lastActivity = Date.now();
    // A aba ociosa não mantém o PostgreSQL acordado. A API valida cada operação.
    async function check() {
      if (document.hidden || cancelled || inFlight) return;
      inFlight = true;
      try {
        const r = await fetch("/api?id=" + active.org.id + "&access=1", {
          cache: "no-store",
        });
        if (cancelled) return;
        if (r.status === 423) {
          location.reload();
          return;
        }
        if (r.status === 401 || r.status === 403 || r.redirected) {
          location.replace("/");
          return;
        }
        if (!r.ok) return;

        const next = (await r.json()) as AccessSnapshot;
        if (
          !cancelled &&
          (next.account !== active.account ||
            next.operator !== active.operator?.id ||
            next.founder !== active.org.founder ||
            next.manager !== active.org.manager ||
            next.supportUntil !== active.org.supportUntil ||
            JSON.stringify(next.enabled) !==
              JSON.stringify(active.org.config.enabled))
        )
          location.reload();
      } catch {
        /* A próxima operação também exige autorização do servidor. */
      } finally {
        inFlight = false;
      }
    }
    const expires = active.org.supportUntil;
    const expiryTimer = expires
      ? setTimeout(() => location.reload(), Math.max(0, expires - Date.now()))
      : undefined;
    const idleMs = 90000;
    const resume = () => {
      if (document.hidden) return;
      lastActivity = Date.now();
      void check();
    };
    const activity = () => {
      if (Date.now() - lastActivity >= idleMs) resume();
      else lastActivity = Date.now();
    };
    const events = ["pointerdown", "keydown", "wheel"] as const;
    const timer = setInterval(() => {
      if (Date.now() - lastActivity < idleMs) void check();
    }, 30000);
    for (const event of events)
      window.addEventListener(event, activity, { passive: true });
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    return () => {
      cancelled = true;
      clearInterval(timer);
      clearTimeout(expiryTimer);
      for (const event of events) window.removeEventListener(event, activity);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
    };
  }, [s]);
}
