"use client";
import { useChatSound, playNotice } from "./chat-sound";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, Search, Send } from "lucide-react";
import { timestamp } from "@/lib/business";
import { parse } from "./ui";
type Contact = {
  contact: string;
  created: number;
  author: string;
  body: string;
};
type Box = {
  now: number;
  appId?: string;
  configId?: string;
  ready: boolean;
  contacts: Contact[];
  messages: (Contact & { id: string; direction: string })[];
};
type SDK = {
  init: (config: object) => void;
  login: (
    cb: (result: { authResponse?: { code: string } }) => void,
    opts: object,
  ) => void;
};
const post = async (data: object) =>
  parse(
    await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "x-nexo": "1", "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );

function Connect({ box }: { box: Box }) {
  const [sdk, load] = useState<SDK>(),
    [error, fail] = useState(""),
    [busy, work] = useState(false);
  const details = useRef<{ line?: string; waba?: string; code?: string }>({});
  const connect = () => {
    const data = details.current;
    if (!data.line || !data.waba || !data.code) return;
    details.current = {};
    work(true);
    post({ action: "connect", ...data })
      .then(() => location.reload())
      .catch((e) => {
        fail(e.message);
        work(false);
      });
  };
  useEffect(() => {
    if (!box.appId) return;
    let live = true;
    const init = () => {
      const fb = (window as Window & { FB?: SDK }).FB;
      if (!live || !fb) return;
      fb.init({
        appId: box.appId,
        version: "v25.0",
        cookie: false,
        xfbml: false,
      });
      load(fb);
    };
    let script = document.querySelector<HTMLScriptElement>("#wa-meta-sdk");
    if (!script) {
      script = document.createElement("script");
      script.src = "https://connect.facebook.net/pt_BR/sdk.js";
      script.id = "wa-meta-sdk";
      script.async = true;
      document.head.appendChild(script);
    }
    function event(e: MessageEvent) {
      if (
        !["https://www.facebook.com", "https://web.facebook.com"].includes(
          e.origin,
        )
      )
        return;
      try {
        const payload =
          typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (payload?.type !== "WA_EMBEDDED_SIGNUP") return;
        if (
          payload.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" ||
          payload.event === "FINISH"
        ) {
          details.current = {
            ...details.current,
            line: payload.data.phone_number_id,
            waba: payload.data.waba_id,
          };
          connect();
        } else if (payload.event === "ERROR" || payload.event === "CANCEL") {
          details.current = {};
          work(false);
          fail("Conexão não concluída.");
        }
      } catch {
        return;
      }
    }
    script.addEventListener("load", init);
    init();
    window.addEventListener("message", event);
    return () => {
      live = false;
      script.removeEventListener("load", init);
      window.removeEventListener("message", event);
    };
  }, [box.appId]);
  return (
    <div className="card staff-panel stack">
      <MessageCircle />
      <h2>Conectar WhatsApp Business</h2>
      <p>
        Use o número de atendimento da plataforma. As novas conversas recebidas
        aparecerão aqui.
      </p>
      {box.appId ? (
        <>
          <p>
            Entre na Meta e escolha sua conta do WhatsApp Business. Se aparecer
            um QR Code, leia-o no aplicativo e confirme a conexão.
          </p>
          <button
            disabled={!sdk || busy}
            className="primary"
            onClick={() => {
              fail("");
              work(true);
              details.current = {};
              sdk?.login(
                (response) => {
                  if (!response.authResponse?.code) {
                    work(false);
                    fail("Autorização cancelada.");
                    return;
                  }
                  details.current.code = response.authResponse.code;
                  connect();
                },
                {
                  config_id: box.configId,
                  response_type: "code",
                  override_default_response_type: true,
                  extras: {
                    featureType: "whatsapp_business_app_onboarding",
                    sessionInfoVersion: "3",
                    setup: {},
                  },
                },
              );
            }}
          >
            Conectar pela Meta
          </button>
          {busy && (
            <button
              className="outline"
              onClick={() => {
                details.current = {};
                work(false);
              }}
            >
              Cancelar
            </button>
          )}
        </>
      ) : (
        <p>
          O administrador técnico precisa configurar o aplicativo da Meta e o
          webhook HTTPS para liberar a conexão. O chat do sistema continua
          disponível.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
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
