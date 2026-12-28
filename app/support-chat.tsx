"use client";
import { ChatSoundToggle } from "./chat-sound";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CircleCheck,
  Star,
  Check,
  Headset,
  LoaderCircle,
  MessageCircle,
  MessageSquarePlus,
  Paperclip,
  Search,
  Send,
  X,
} from "lucide-react";
import "./support-chat.css";
import { Capture } from "./capture";
import { type Platform, timestamp } from "@/lib/business";
import { initials, parse } from "./ui";

type Message = {
  id: string;
  created: number;
  author: string;
  staff: boolean;
  text: string;
  photo: boolean;
  closure?: {
    closedAt: number;
    closedBy: string;
    rating?: number;
    ratedAt?: number;
  };
  media?: "audio" | "video" | "image";
};
type Thread = { messages: Message[]; phone: string; customerPhone?: string };
type Preview = {
  company: string;
  closed?: boolean;
  created: number;
  staff: boolean;
  preview: string;
};
const day = (ms: number) => timestamp(ms).slice(0, 10);
const hour = (ms: number) => timestamp(ms).slice(-8, -3);
const normalize = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
function Avatar({ name }: { name: string }) {
  return (
    <span className="chat-avatar" aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function AdminChat({ company }: { company?: string }) {
  const [data, setData] = useState<Platform>();
  const [error, fail] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api", { cache: "no-store", signal: abort.signal })
      .then((r) => parse<Platform>(r))
      .then(setData)
      .catch((e) => {
        if (!abort.signal.aborted) fail(e.message);
      });
    return () => abort.abort();
  }, []);
  if (!data) return <p role="status">{error || "Carregando atendimentos…"}</p>;
  return <SupportDesk data={data} initial={company} />;
}

import { WhatsAppDesk } from "./wa-desk";
export function SupportDesk({
  data,
  initial = "",
}: {
  data: Platform;
  initial?: string;
}) {
  const [wa, set] = useState(initial.startsWith("wa:"));
  const [drafts] = useState(() => new Map<string, string>());
  return (
    <section className="chat-frame">
      <div className="chat-tabs channels">
        <button aria-pressed={!wa} onClick={() => set(false)}>
          Chat do sistema
        </button>
        <button aria-pressed={wa} onClick={() => set(true)}>
          WhatsApp Business
        </button>
      </div>
      {wa ? (
        <WhatsAppDesk
          drafts={drafts}
          initial={initial.startsWith("wa:") ? initial.slice(3) : ""}
        />
      ) : (
        <InternalDesk
          drafts={drafts}
          data={data}
          initial={initial.startsWith("wa:") ? "" : initial}
        />
      )}
    </section>
  );
}
function InternalDesk({
  data,
  drafts,
  initial = "",
}: {
  drafts: Map<string, string>;
  data: Platform;
  initial?: string;
}) {
  const [selected, select] = useState(initial);
  const [today, setToday] = useState(() => day(Date.now()));
  const [query, search] = useState("");
  const [filter, filterBy] = useState("Todas");
  const [reading, setReading] = useState(!!initial);
  const finder = useRef<HTMLInputElement>(null);
  const [recent, setRecent] = useState<Preview[]>([]);
  const listVersion = useRef(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    async function reload() {
      const version = ++listVersion.current;
      try {
        const rows = await parse<Preview[]>(
          await fetch("/api/atendimento", { cache: "no-store" }),
        );
        if (live && version === listVersion.current) {
          setRecent(rows);
          setToday(day(Date.now()));
          setError("");
        }
      } catch (e) {
        if (live) setError((e as Error).message);
      }
    }
    void reload();
    const timer = setInterval(reload, 10000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  const byCompany = new Map(recent.map((r) => [r.company, r]));
  const clients = data.directory
    .filter((c) => c.kind === "client")
    .sort(
      (a, b) =>
        (byCompany.get(b.id)?.created || 0) -
        (byCompany.get(a.id)?.created || 0),
    );
  const active =
    clients.find((c) => c.id === selected) ??
    (clients.length === 1 ? clients[0] : undefined);
  const visible = clients.filter((c) => {
    const last = byCompany.get(c.id);
    return (
      normalize(c.name + " " + (c.contact ?? "")).includes(normalize(query)) &&
      (filter === "Todas" ||
        (filter === "Encerradas"
          ? last?.closed
          : filter === "Pendentes"
            ? last?.staff === false
            : !last))
    );
  });
  return (
    <section className="chat-frame" aria-label="Atendimento">
      <div className={"chat-desk" + (reading && active ? " chat-reading" : "")}>
        <div className="chat-inbox">
          <div className="chat-title">
            <h1>Conversas</h1>
            <button
              className="chat-circle"
              aria-label="Nova conversa"
              title="Nova conversa"
              onClick={() => {
                filterBy("Todas");
                search("");
                finder.current?.focus();
              }}
            >
              <MessageSquarePlus />
            </button>
          </div>
          <div className="chat-search">
            <Search />
            <input
              ref={finder}
              aria-label="Pesquisar empresas"
              placeholder="Pesquisar empresa ou contato"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {query && (
              <button aria-label="Limpar busca" onClick={() => search("")}>
                <X />
              </button>
            )}
          </div>
          <div className="chat-tabs">
            {["Todas", "Pendentes", "Novas", "Encerradas"].map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => filterBy(k)}
              >
                {k}
              </button>
            ))}
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="chat-list">
            {visible.map((c) => {
              const last = byCompany.get(c.id);
              return (
                <button
                  key={c.id}
                  className="chat-contact"
                  aria-current={active?.id === c.id}
                  onClick={() => {
                    select(c.id);
                    setReading(true);
                  }}
                >
                  <Avatar name={c.name} />
                  <span className="chat-copy">
                    <span>
                      <strong>{c.name}</strong>
                      {last && (
                        <time>
                          {day(last.created) === today
                            ? hour(last.created)
                            : day(last.created)}
                        </time>
                      )}
                    </span>
                    <span>
                      <small>
                        {last
                          ? (last.staff ? "Suporte · " : "") + last.preview
                          : "Iniciar conversa"}
                      </small>
                      {last && !last.staff && (
                        <i aria-label="Aguardando resposta" role="img" />
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
            {!visible.length && (
              <p>
                {!clients.length
                  ? "Nenhuma empresa assinante."
                  : query
                    ? "Nenhuma empresa encontrada."
                    : filter === "Encerradas"
                      ? "Nenhum atendimento encerrado."
                      : filter === "Pendentes"
                        ? "Nenhuma resposta pendente."
                        : "Todas as empresas já têm conversa."}
              </p>
            )}
          </div>
        </div>
        {active ? (
          <SupportChat
            key={active.id}
            drafts={drafts}
            id={active.id}
            admin
            name={active.name}
            contact={active.contact}
            back={() => setReading(false)}
            sent={(m) => {
              listVersion.current++;
              setRecent((prev) => [
                {
                  company: active.id,
                  staff: m.closure ? true : m.staff,
                  closed: !!m.closure,
                  created: m.closure?.closedAt ?? m.created,
                  preview: m.closure
                    ? "Encerrado · Aguardando avaliação"
                    : m.text ||
                      (m.media === "audio"
                        ? "Áudio"
                        : m.media === "video"
                          ? "Gravação da tela"
                          : "Foto"),
                },
                ...prev.filter((r) => r.company !== active.id),
              ]);
            }}
          />
        ) : (
          <div className="chat-empty">
            <Headset />
            <h2>Atendimento</h2>
            <p>Escolha uma empresa para iniciar ou continuar a conversa.</p>
          </div>
        )}
      </div>
    </section>
  );
}

export function SupportChat({
  id,
  admin = false,
  name = "Suporte Lizzo",
  contact,
  back,
  sent,
  drafts,
}: {
  drafts?: Map<string, string>;
  id: string;
  admin?: boolean;
  name?: string;
  contact?: string | null;
  back?: () => void;
  sent?: (m: Message) => void;
}) {
  const url = "/api/atendimento?id=" + encodeURIComponent(id);
  const [thread, setThread] = useState<Thread>();
  const [text, setText] = useState(() => drafts?.get(id) ?? ""),
    [photo, setPhoto] = useState<File>();
  const [busy, work] = useState(false),
    [error, fail] = useState(""),
    [offline, warn] = useState("");
  const input = useRef<HTMLInputElement>(null),
    log = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const lastMessage = thread?.messages.at(-1);
  const last = lastMessage?.id;
  const closed = lastMessage?.closure?.closedAt;
  const [closing, confirmClose] = useState("");
  const [review, chooseRating] = useState<{ id: string; score: number }>();
  const [recording, record] = useState(false),
    [draft, setDraft] = useState("");
  const destination = admin ? thread?.customerPhone : thread?.phone;
  const needsText =
    !admin &&
    (!last || !!closed) &&
    !!photo &&
    !photo.type.startsWith("image/");
  const [panel, panelSet] = useState("");
  const [term, find] = useState("");
  const [preview, setPreview] = useState("");
  const [today, setToday] = useState(() => day(Date.now()));
  const [saved, setSaved] = useState(false);
  const composer = useRef<HTMLTextAreaElement>(null);
  const follow = useRef(true);
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);
  useEffect(() => {
    if (log.current && follow.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [last, closed]);
  useEffect(() => {
    let live = true;
    async function refresh() {
      const version = ++generation.current;
      try {
        const result = await parse<Thread>(
          await fetch(url, { cache: "no-store" }),
        );
        if (live && version === generation.current) {
          setThread(result);
          setToday(day(Date.now()));
          warn("");
        }
      } catch (e) {
        if (live) warn((e as Error).message);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 6000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [url]);
  function resolveChat(action: "close" | "rate", id: string, rating?: number) {
    const form = new FormData();
    form.set("action", action);
    form.set("messageId", id);
    if (rating) form.set("rating", String(rating));
    void submit(form);
  }
  async function submit(body: FormData) {
    if (busy || !thread) return;
    work(true);
    fail("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "x-nexo": "1" },
        body,
      });
      if (body.has("action")) {
        const result = await parse<Message>(res);
        if (body.get("action") === "close") {
          follow.current = true;
          sent?.(result);
          panelSet("");
          find("");
        }
        confirmClose("");
        chooseRating(undefined);
        setThread(
          (t) =>
            t && {
              ...t,
              messages: t.messages.map((m) =>
                m.id === result.id ? result : m,
              ),
            },
        );
      } else if (body.has("phone")) {
        const { phone, customerPhone } = await parse<{
          phone: string;
          customerPhone: string;
        }>(res);
        setThread((t) => t && { ...t, phone, customerPhone });
        setSaved(true);
      } else {
        const msg = await parse<Message>(res);
        sent?.(msg);
        follow.current = true;
        panelSet("");
        find("");
        setThread(
          (t) =>
            t && {
              ...t,
              messages: [
                ...t.messages.filter((m) => m.id !== msg.id),
                msg,
              ].slice(-100),
            },
        );
        if (drafts?.get(id) === text) drafts.delete(id);
        setText("");
        setPhoto(undefined);
        setPreview("");
        if (composer.current) composer.current.style.height = "";
        requestAnimationFrame(() => composer.current?.focus());
        if (input.current) input.current.value = "";
      }
      generation.current++;
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  const messages =
    thread?.messages.filter(
      (m) =>
        !normalize(term) ||
        normalize(m.author + " " + m.text).includes(normalize(term)),
    ) ?? [];
  function toggle(next: string) {
    find("");
    setSaved(false);
    panelSet(panel === next ? "" : next);
  }
  function attach(file?: File) {
    if (!file) return;
    if (
      file.size > 4000000 ||
      ![
        "image/jpeg",
        "image/png",
        "image/webp",
        "audio/webm",
        "video/webm",
        "audio/mp4",
        "video/mp4",
      ].includes(file.type)
    ) {
      fail("Escolha uma imagem JPG, PNG ou WebP de até 4 MB.");
      return;
    }
    fail("");
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  }
  return (
    <section
      className={"chat-room" + (admin ? "" : " chat-single")}
      data-chat-active={id}
      aria-label={"Conversa com " + name}
    >
      <div className="chat-head">
        {admin && (
          <button
            className="icon chat-back"
            aria-label="Voltar às conversas"
            disabled={recording}
            onClick={back}
          >
            <ArrowLeft />
          </button>
        )}
        {admin ? (
          <Avatar name={name} />
        ) : (
          <span className="chat-avatar">
            <Headset />
          </span>
        )}
        <div className="chat-person">
          <strong>{name}</strong>
          <small>
            {contact ||
              (admin ? "Empresa cliente" : "Atendimento pela plataforma")}
          </small>
        </div>
        <ChatSoundToggle />
        {admin && last && !closed && panel !== "phone" && (
          <button
            type="button"
            className="chat-end"
            title="Finalizar atendimento"
            aria-label="Finalizar atendimento"
            disabled={busy || recording}
            onClick={() => confirmClose(last)}
          >
            <CircleCheck />
            <span>Finalizar atendimento</span>
          </button>
        )}
        <button
          className="icon"
          title="Buscar na conversa"
          aria-label="Buscar na conversa"
          disabled={recording}
          aria-expanded={panel === "search"}
          onClick={() => toggle("search")}
        >
          <Search />
        </button>
      </div>
      <div className="chat-tabs channels">
        <button
          type="button"
          aria-pressed={panel !== "phone"}
          onClick={() => {
            panelSet("");
            find("");
          }}
        >
          Chat do sistema
        </button>
        <button
          type="button"
          disabled={recording}
          aria-pressed={panel === "phone"}
          onClick={() => {
            panelSet("phone");
            find("");
            setSaved(false);
          }}
        >
          <MessageCircle />
          {admin ? "Contatos" : "WhatsApp"}
        </button>
      </div>
      {closing && closing === last && !closed && panel !== "phone" && (
        <div
          className="chat-confirm"
          role="group"
          aria-label="Confirmar encerramento"
        >
          <span>
            Finalizar o atendimento de {name}? O cliente poderá avaliar.
          </span>
          <button
            type="button"
            disabled={busy}
            className="outline"
            onClick={() => confirmClose("")}
          >
            Voltar
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => resolveChat("close", closing)}
          >
            Finalizar
          </button>
        </div>
      )}
      {panel === "search" && (
        <div className="chat-tools">
          <div className="chat-search">
            <Search />
            <input
              aria-label="Buscar mensagens"
              autoFocus
              placeholder="Buscar mensagens"
              value={term}
              onKeyDown={(e) => {
                if (e.key === "Escape") toggle("search");
              }}
              onChange={(e) => find(e.target.value)}
            />
            <button aria-label="Fechar busca" onClick={() => toggle("search")}>
              <X />
            </button>
          </div>
        </div>
      )}
      {panel === "phone" && thread && (
        <div className="whatsapp-area">
          <div className="staff-panel stack card">
            <h2>
              <MessageCircle /> WhatsApp · {name}
            </h2>
            {admin && (
              <form
                className="pos-stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit(new FormData(e.currentTarget));
                }}
              >
                <label>
                  WhatsApp do cliente
                  <input
                    name="customerPhone"
                    defaultValue={thread.customerPhone}
                    inputMode="tel"
                    placeholder="5511999999999"
                    pattern="[1-9][0-9]{9,14}"
                    maxLength={15}
                    onChange={() => setSaved(false)}
                  />
                </label>
                <label>
                  WhatsApp do suporte para esta empresa
                  <input
                    name="phone"
                    defaultValue={thread.phone}
                    inputMode="tel"
                    placeholder="5511999999999"
                    pattern="[1-9][0-9]{9,14}"
                    maxLength={15}
                    onChange={() => setSaved(false)}
                  />
                </label>
                <small>Inclua DDI e DDD. Use apenas números.</small>
                <button className="outline" disabled={busy}>
                  Salvar contatos
                </button>
                {saved && <small role="status">Contatos salvos.</small>}
              </form>
            )}
            {destination ? (
              <>
                <label>
                  Mensagem para +{destination}
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Escreva uma mensagem opcional"
                  />
                </label>
                <a
                  className="primary"
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://wa.me/" +
                    destination +
                    (draft.trim()
                      ? "?text=" + encodeURIComponent(draft.trim())
                      : "")
                  }
                >
                  Abrir WhatsApp
                </a>
              </>
            ) : (
              <p>
                {admin
                  ? "Salve o número do cliente para iniciar uma conversa."
                  : "O número de suporte ainda não foi configurado. Use o chat do sistema."}
              </p>
            )}
            <small>
              Confira o destinatário e confirme o envio no WhatsApp. O histórico
              e os anexos do sistema permanecem separados.
            </small>
          </div>
        </div>
      )}
      {offline && (
        <p role="alert" className="chat-error">
          {offline}
        </p>
      )}
      <div
        className="chat-history"
        hidden={panel === "phone"}
        role="log"
        aria-label="Mensagens do atendimento"
        ref={log}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 64;
        }}
      >
        {!thread && !offline && (
          <small className="chat-date">Carregando mensagens…</small>
        )}
        {thread && !messages.length && (
          <div className="chat-intro">
            {term
              ? "Nenhuma mensagem encontrada."
              : admin
                ? "Envie uma mensagem ou foto para iniciar a conversa."
                : "Descreva sua dúvida ou envie uma foto para iniciar. Evite senhas e dados de pagamento."}
          </div>
        )}
        {thread?.messages.length === 100 && (
          <small className="chat-date">100 mensagens mais recentes</small>
        )}
        {messages.map((m, i) => {
          const mine = m.staff === admin;
          const stamp = day(m.created);
          return (
            <div className="chat-line" key={m.id}>
              {(!i || day(messages[i - 1].created) !== stamp) && (
                <div className="chat-date">
                  {stamp === today ? "Hoje" : stamp}
                </div>
              )}
              <article className={"chat-bubble" + (mine ? " chat-mine" : "")}>
                <b>
                  {m.author}
                  {m.staff ? " · Atendimento" : ""}
                </b>
                {m.media === "audio" ? (
                  <audio controls preload="none" src={url + "&photo=" + m.id} />
                ) : m.media === "video" ? (
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={url + "&photo=" + m.id}
                  />
                ) : (
                  m.photo && (
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={url + "&photo=" + m.id}
                    >
                      <img
                        alt="Foto do atendimento"
                        src={url + "&photo=" + m.id}
                        onLoad={() => {
                          if (log.current && follow.current)
                            log.current.scrollTop = log.current.scrollHeight;
                        }}
                      />
                    </a>
                  )
                )}
                <div className="chat-body">
                  {m.text}
                  <time title={timestamp(m.created)}>
                    {hour(m.created)}
                    {mine && <Check aria-label="Enviada" />}
                  </time>
                </div>
              </article>
              {m.closure && (
                <section
                  className="chat-survey"
                  aria-label="Avaliação do atendimento"
                >
                  <b>
                    <CircleCheck />
                    Atendimento finalizado
                  </b>
                  <small>
                    {m.closure.closedBy} · {timestamp(m.closure.closedAt)}
                  </small>
                  {m.closure.rating ? (
                    <strong role="status">
                      <Star fill="currentColor" />
                      {m.closure.rating} de 5
                      {!admin && " · Obrigado pela avaliação!"}
                    </strong>
                  ) : admin ? (
                    <small>Aguardando avaliação do cliente</small>
                  ) : (
                    <>
                      <p>Como foi o atendimento?</p>
                      <div role="group" aria-label="Nota de 1 a 5">
                        <div className="chat-stars">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              type="button"
                              key={n}
                              disabled={busy}
                              aria-label={n + " de 5"}
                              aria-pressed={
                                review?.id === m.id && review.score === n
                              }
                              onClick={() =>
                                chooseRating({ id: m.id, score: n })
                              }
                            >
                              <Star
                                fill={
                                  review?.id === m.id && review.score >= n
                                    ? "currentColor"
                                    : "none"
                                }
                              />
                            </button>
                          ))}
                        </div>
                        <button
                          className="primary"
                          type="button"
                          disabled={busy || review?.id !== m.id}
                          onClick={() =>
                            resolveChat("rate", m.id, review?.score)
                          }
                        >
                          Enviar avaliação
                        </button>
                      </div>
                    </>
                  )}
                </section>
              )}
            </div>
          );
        })}
      </div>
      {error && (
        <p className="chat-error" role="alert">
          {error}
        </p>
      )}
      {thread && (
        <form
          className="chat-compose"
          hidden={panel === "phone"}
          onSubmit={(e) => {
            e.preventDefault();
            if (recording || (!text.trim() && (!photo || needsText))) return;
            const body = new FormData();
            body.set("text", text.trim());
            if (photo) body.set("photo", photo);
            void submit(body);
          }}
        >
          {closed && (
            <small className="chat-restart">
              Enviar uma mensagem inicia um novo atendimento.
            </small>
          )}
          {photo && (
            <div className="chat-attachment">
              {preview &&
                (photo.type.startsWith("audio") ? (
                  <audio controls src={preview} />
                ) : photo.type.startsWith("video") ? (
                  <video controls playsInline src={preview} />
                ) : (
                  <img src={preview} alt="Prévia da foto" />
                ))}
              <span>{photo.name}</span>
              <button
                className="icon"
                type="button"
                disabled={busy}
                aria-label="Remover anexo"
                onClick={() => {
                  setPhoto(undefined);
                  setPreview("");
                }}
              >
                <X />
              </button>
            </div>
          )}
          {needsText && (
            <small>
              Para abrir o atendimento, inclua também uma descrição.
            </small>
          )}
          <div className="chat-compose-row">
            <input
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              ref={input}
              onChange={(e) => {
                attach(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="icon"
              title="Anexar foto · até 4 MB"
              aria-label="Anexar foto"
              disabled={busy || recording}
              onClick={() => input.current?.click()}
            >
              <Paperclip />
            </button>
            <Capture
              disabled={!!photo || busy}
              onFile={attach}
              fail={fail}
              active={record}
            />
            <textarea
              hidden={recording}
              ref={composer}
              aria-label="Mensagem"
              rows={1}
              maxLength={2000}
              readOnly={busy}
              value={text}
              placeholder={closed ? "Novo atendimento" : "Digite uma mensagem"}
              onPaste={(e) => {
                const file = e.clipboardData.files[0];
                if (file && !busy) {
                  e.preventDefault();
                  attach(file);
                }
              }}
              onChange={(e) => {
                const el = e.target;
                if (el.value) drafts?.set(id, el.value);
                else drafts?.delete(id);
                setText(el.value);
                el.style.height = "auto";
                el.style.height = el.scrollHeight + "px";
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  if (!e.repeat) e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button
              className="chat-circle"
              aria-label={last ? "Enviar mensagem" : "Iniciar atendimento"}
              title="Enviar mensagem"
              disabled={
                busy || recording || (!text.trim() && (!photo || needsText))
              }
            >
              {busy ? <LoaderCircle className="spin" /> : <Send />}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
