"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, Search, Send } from "lucide-react";
import { timestamp } from "@lizzo/domain/format/dates";
import { parse } from "../../shared/http/client";
import type { Box } from "@lizzo/contracts/support/whatsapp";
import { post } from "./whatsapp-client";
import { Connect } from "./whatsapp-connect";

export function WhatsAppDesk({
  initial,
  drafts,
}: {
  initial: string;
  drafts: Map<string, string>;
}) {
  const [contact, pick] = useState(initial),
    [data, set] = useState<Box>(),
    [term, search] = useState(""),
    [draft, write] = useState(() => drafts.get("wa:" + initial) ?? ""),
    [error, fail] = useState(""),
    [busy, work] = useState(false),
    [rev, reload] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    const run = async () => {
      try {
        const d = await parse<Box>(
          await fetch("/api/whatsapp?contact=" + encodeURIComponent(contact), {
            cache: "no-store",
          }),
        );
        if (live) set(d);
      } catch (e) {
        if (live) fail((e as Error).message);
      }
    };
    void run();
    const timer = setInterval(run, 6500);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [contact, rev]);
  const last = data?.messages.at(-1)?.id;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last]);
  const current = data?.contacts.find((x) => x.contact === contact);
  if (!data) return <p role="status">{error || "Carregando canal…"}</p>;
  if (!data.ready) return <Connect box={data} />;
  const allowed = current && data.now - current.created < 86400000;
  function open(n: string) {
    pick(n);
    write(drafts.get("wa:" + n) ?? "");
    fail("");
  }
  return (
    <div className={"chat-desk" + (contact ? " chat-reading" : "")}>
      <div className="chat-inbox">
        <div className="chat-title">
          <h1>WhatsApp</h1>
        </div>
        <div className="chat-search">
          <Search />
          <input
            placeholder="Nome ou número"
            aria-label="Pesquisar contatos"
            value={term}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <div className="chat-list">
          {data.contacts
            .filter((c) =>
              (c.author + " " + c.contact)
                .toLowerCase()
                .includes(term.toLowerCase()),
            )
            .map((c) => (
              <button
                className="chat-contact"
                disabled={busy}
                aria-pressed={contact === c.contact}
                key={c.contact}
                onClick={() => open(c.contact)}
              >
                <span className="chat-avatar">
                  <MessageCircle />
                </span>
                <span className="chat-copy">
                  <b>{c.author}</b>
                  <small>+{c.contact}</small>
                  <small>{c.body.slice(0, 65)}</small>
                </span>
              </button>
            ))}
          {!data.contacts.length && <p>Aguardando a primeira mensagem.</p>}
        </div>
      </div>
      {current ? (
        <div className="chat-room" data-chat-active={"wa:" + contact}>
          <div className="chat-head">
            <button
              className="icon chat-back"
              aria-label="Voltar"
              disabled={busy}
              onClick={() => open("")}
            >
              <ArrowLeft />
            </button>
            <div className="chat-person">
              <strong>{current.author}</strong>
              <small> +{contact}</small>
            </div>
          </div>
          <div className="chat-history" ref={log}>
            {data.messages
              .filter((m) => m.contact === contact)
              .map((m) => (
                <div className="chat-line" key={m.id}>
                  <article
                    className={
                      "chat-bubble" +
                      (m.direction === "out" ? " chat-mine" : "")
                    }
                  >
                    <b>{m.author}</b>
                    <div className="chat-body">{m.body}</div>
                    <small>{timestamp(m.created)}</small>
                  </article>
                </div>
              ))}
          </div>
          {error && (
            <p role="alert" className="chat-error">
              {error}
            </p>
          )}
          {allowed ? (
            <form
              className="chat-compose"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy || !draft.trim()) return;
                work(true);
                fail("");
                try {
                  await post({ contact, text: draft });
                  if (drafts.get("wa:" + contact) === draft)
                    drafts.delete("wa:" + contact);
                  write("");
                  reload((r) => r + 1);
                } catch (e) {
                  fail((e as Error).message);
                } finally {
                  work(false);
                }
              }}
            >
              <div className="chat-compose-row">
                <textarea
                  rows={2}
                  placeholder="Responder pelo WhatsApp"
                  aria-label="Resposta pelo WhatsApp"
                  value={draft}
                  disabled={busy}
                  maxLength={3500}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value) drafts.set("wa:" + contact, value);
                    else drafts.delete("wa:" + contact);
                    write(value);
                  }}
                />
                <button
                  className="chat-circle"
                  disabled={busy || !draft.trim()}
                  aria-label="Enviar pelo WhatsApp"
                >
                  <Send />
                </button>
              </div>
            </form>
          ) : (
            <p className="chat-error">
              Janela de 24 horas encerrada. Aguarde uma nova mensagem.
            </p>
          )}
        </div>
      ) : (
        <div className="chat-empty">
          <MessageCircle />
          <h2>WhatsApp Business</h2>
          <p>Escolha uma conversa recebida.</p>
        </div>
      )}
    </div>
  );
}
