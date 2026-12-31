"use client";

import { useEffect, useRef, useState } from "react";
import { Headset, MessageSquarePlus, Search, X } from "lucide-react";
import type { Platform } from "@lizzo/contracts/workspace/session";
import { parse } from "../../shared/http/client";
import { WhatsAppDesk } from "./whatsapp-desk";
import type { Preview } from "@lizzo/contracts/support/chat";
import { day, hour, normalize, Avatar } from "./chat-display";
import { SupportChat } from "./support-chat";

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
