"use client";

import { useChatSound, playNotice } from "./chat-sound";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import type { Box } from "@lizzo/contracts/support/whatsapp";

export function ChatPopup({
  company,
  open,
}: {
  company?: string;
  open: (id: string) => void;
}) {
  useChatSound();
  const [notice, set] = useState<{
    id: string;
    title: string;
    body: string;
    stamp: number;
  }>();
  useEffect(() => {
    let live = true;
    const seen = new Map<string, number>();
    const check = (
      id: string,
      stamp: number,
      title: string,
      body: string,
      notify: boolean,
    ) => {
      const old = seen.get(id) ?? started;
      if (stamp <= old) return;
      seen.set(id, stamp);
      const reading =
        !document.hidden &&
        Array.from(
          document.querySelectorAll<HTMLElement>("[data-chat-active]"),
        ).some(
          (el) =>
            el.dataset.chatActive === id && el.getClientRects().length > 0,
        );
      if (notify && live && !reading) {
        set({ id, title, body, stamp });
        playNotice();
      }
    };
    const started = Date.now() - 500;
    const run = async () => {
      try {
        const r = await fetch(
          "/api/atendimento" +
            (company ? "?id=" + encodeURIComponent(company) : ""),
          { cache: "no-store" },
        );
        if (!r.ok || !live) return;
        if (company) {
          const { messages } = (await r.json()) as {
            messages: Array<{
              created: number;
              author: string;
              text?: string;
              closure?: { closedAt: number; rating?: number };
              staff: boolean;
            }>;
          };
          const msg = messages?.at(-1);
          if (msg?.closure)
            check(
              company,
              msg.closure.closedAt,
              "Atendimento finalizado",
              "Como foi o atendimento? Dê uma nota de 1 a 5.",
              !msg.closure.rating,
            );
          else if (msg)
            check(
              company,
              msg.created,
              msg.author + " · Atendimento",
              msg.text || "Novo anexo",
              msg.staff,
            );
        } else {
          for (const row of (await r.json()) as Array<{
            company: string;
            created: number;
            preview: string;
            staff: boolean;
          }>)
            check(
              row.company,
              row.created,
              "Nova mensagem de cliente",
              row.preview,
              !row.staff,
            );
          const wa = await fetch("/api/whatsapp", { cache: "no-store" });
          if (wa.ok)
            for (const c of ((await wa.json()) as Box).contacts.reverse())
              check(
                "wa:" + c.contact,
                c.created,
                "WhatsApp · " + c.author,
                c.body,
                true,
              );
        }
      } catch {
        return;
      }
    };
    void run();
    const timer = setInterval(run, 6000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [company]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => set(undefined), 9000);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;
  return (
    <div role="status" className="chat-notice">
      <MessageCircle />
      <button
        onClick={() => {
          open(notice.id);
          set(undefined);
        }}
      >
        <strong>{notice.title}</strong>
        <small>{notice.body.slice(0, 90)}</small>
        <b>Abrir conversa</b>
      </button>
      <button
        aria-label="Dispensar notificação"
        className="icon"
        onClick={() => set(undefined)}
      >
        ×
      </button>
    </div>
  );
}
