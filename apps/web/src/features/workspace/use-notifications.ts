import { useSyncExternalStore } from "react";
import { warnings } from "@lizzo/domain/reports/warnings";
import type { Session } from "@lizzo/contracts/workspace/session";

const temporaryReads = new Map<string, string>();

function subscribeReads(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("lizzo-read", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("lizzo-read", refresh);
  };
}

export function useNotifications(s?: Session) {
  const key = s
    ? "lizzo-read:" + (s.operator?.id || s.account) + ":" + s.org.id
    : "";
  function snapshot() {
    if (!key) return "";
    try {
      return temporaryReads.get(key) ?? localStorage.getItem(key) ?? "";
    } catch {
      return temporaryReads.get(key) ?? "";
    }
  }
  const raw = useSyncExternalStore(subscribeReads, snapshot, () => "");
  const read = new Set(raw.split("\n"));
  const alerts = (s ? warnings(s.entries, s.org.config) : []).map(
    ({ e, info }) => {
      const id = JSON.stringify([e.id, e.updatedAt || e.created, info]);
      return { e, info, id, unread: !read.has(id) };
    },
  );
  function mark(id?: string) {
    const known = new Set(snapshot().split("\n"));
    const value = alerts
      .filter((a) => !id || a.id === id || known.has(a.id))
      .map((a) => a.id)
      .join("\n");
    try {
      localStorage.setItem(key, value);
      temporaryReads.delete(key);
    } catch {
      temporaryReads.set(key, value);
    }
    window.dispatchEvent(new Event("lizzo-read"));
  }
  return { alerts, mark, unread: alerts.filter((a) => a.unread).length };
}
