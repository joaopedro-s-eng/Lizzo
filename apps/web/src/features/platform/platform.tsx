"use client";
import { useState } from "react";
import {
  ClipboardCheck,
  ArrowUpRight,
  Boxes,
  Building2,
  RefreshCw,
  Inbox,
  Layers3,
  LogOut,
  Plus,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import { presets } from "@lizzo/contracts/companies/modules";
import { standard } from "@lizzo/domain/companies/modules";
import type { Platform, Session } from "@lizzo/contracts/workspace/session";
import { LeadInbox } from "../commercial/signup";
import { ChatPopup } from "../support/chat-popup";
import { SupportDesk } from "../support/support-desk";
import { MessagesSquare } from "lucide-react";
import { Mark } from "../../shared/ui/icons";
import { parse, post } from "../../shared/http/client";
import { Directory } from "./directory";
import { PlatformAccounts } from "./platform-accounts";
import { ReviewHub } from "../acceptance/acceptance";
import { ThemePicker } from "../../shared/theme/theme";

export function PlatformHome({
  data,
  open,
  profile,
  refreshed,
  logout,
  problem,
}: {
  data: Platform;
  open: (s: Session) => void;
  profile: () => void;
  refreshed: (next: Platform) => void;
  logout: () => void;
  problem: string;
}) {
  const [tab, setTab] = useState("home");
  const [chatId, setChatId] = useState("");
  const [error, fail] = useState("");
  const [busy, work] = useState(false);
  const [creating, create] = useState(false);
  const internal = data.spaces.filter((s) => s.internal);
  const shared = data.spaces.filter((s) => !s.internal);
  async function enter(
    action: "create" | "demo" | "open",
    values?: FormData,
    id?: string,
  ) {
    if (busy) return;
    work(true);
    fail("");
    try {
      const config =
        values &&
        standard(String(values.get("model")), String(values.get("name")));
      const session =
        action === "open"
          ? await parse<Session>(
              await fetch("/api?id=" + id, { cache: "no-store" }),
            )
          : await post<Session>({ op: action, config });
      open(session);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  async function reload() {
    if (busy) return;
    work(true);
    fail("");
    try {
      const result = await fetch("/api", { cache: "no-store" });
      if (result.status === 401) {
        location.reload();
        return;
      }
      const next = await parse<Platform | Session>(result);
      if (!("platform" in next)) {
        location.reload();
        return;
      }
      refreshed(next);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work(false);
    }
  }
  const links = [
    { key: "home", label: "Empresas e clientes", Icon: UsersRound },
    { key: "accounts", label: "Contas", Icon: ShieldCheck },
    { key: "models", label: "Modelos internos", Icon: Layers3 },
    { key: "leads", label: "Comercial", Icon: Inbox },
    { key: "chat", label: "Atendimento", Icon: MessagesSquare },
    { key: "review", label: "Homologação", Icon: ClipboardCheck },
  ];
  return (
    <div className="platform">
      <ChatPopup
        open={(id) => {
          setChatId(id);
          setTab("chat");
        }}
      />
      <header className="platform-head">
        <div className="platform-wrap flex between">
          <div className="wordmark">
            <Mark />
            Lizzo
          </div>
          <div className="flex">
            <ThemePicker />
            <button
              aria-label="Meu perfil"
              className="platform-user"
              onClick={profile}
            >
              <UserRound />
              <span>Meu perfil</span>
            </button>
            <button
              className="icon"
              aria-label="Sair"
              title="Sair"
              onClick={logout}
            >
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main
        className={
          tab === "chat" ? "platform-wrap chat-platform" : "platform-wrap"
        }
      >
        <div className="platform-title">
          <div>
            <small className="platform-eyebrow">ADMINISTRAÇÃO · LIZZO</small>
            <h1>Painel da plataforma</h1>
            <p>
              {data.user} ·{" "}
              {data.representation || "Administrador da plataforma"}
            </p>
          </div>
          <div className="flex wrap">
            {tab !== "chat" && (
              <button
                className="primary"
                onClick={() => {
                  setChatId("");
                  setTab("chat");
                }}
              >
                <MessagesSquare /> Iniciar atendimento
              </button>
            )}
            {tab !== "leads" && tab !== "accounts" && (
              <button className="outline" disabled={busy} onClick={reload}>
                <RefreshCw className={busy ? "spin" : ""} />
                Atualizar lista
              </button>
            )}
          </div>
        </div>
        <nav className="platform-tabs" aria-label="Administração">
          {links.map(({ key, label, Icon }) => (
            <button
              key={key}
              aria-current={tab === key ? "page" : undefined}
              onClick={() => {
                setTab(key);
                fail("");
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>
        {(problem || error) && (
          <p className="error" role="alert">
            {problem || error}
          </p>
        )}
        {tab === "chat" ? (
          <SupportDesk key={chatId} data={data} initial={chatId} />
        ) : tab === "accounts" ? (
          <PlatformAccounts />
        ) : tab === "review" ? (
          <ReviewHub data={data} />
        ) : tab === "leads" ? (
          <LeadInbox />
        ) : tab === "home" ? (
          <>
            <div className="platform-stats">
              {[
                {
                  label: "Empresas clientes",
                  value: data.subscriptions,
                  Icon: Building2,
                },
                {
                  label: "Modelos internos",
                  value: internal.length,
                  Icon: Boxes,
                },
                {
                  label: "Acessos autorizados",
                  value: shared.length,
                  Icon: ShieldCheck,
                },
              ].map(({ label, value, Icon }) => (
                <div className="card" key={label}>
                  <span>
                    <Icon />
                  </span>
                  <div>
                    <small>{label}</small>
                    <strong>{value}</strong>
                  </div>
                </div>
              ))}
            </div>
            <Directory
              data={data}
              chat={(id) => {
                setChatId(id);
                setTab("chat");
              }}
              busy={busy}
              enter={(item) =>
                enter(
                  item.kind === "internal" ? "demo" : "open",
                  undefined,
                  item.id,
                )
              }
            />
          </>
        ) : (
          <section className="card platform-card stack">
            <div className="flex between wrap">
              <div>
                <h2>Modelos internos</h2>
                <p>Teste módulos e identidade visual usando dados fictícios.</p>
              </div>
              <button
                className="primary"
                onClick={() => create(!creating)}
                disabled={busy}
              >
                {creating ? (
                  "Cancelar"
                ) : (
                  <>
                    <Plus />
                    Novo modelo
                  </>
                )}
              </button>
            </div>
            {creating && (
              <form
                className="model-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void enter("create", new FormData(e.currentTarget));
                }}
              >
                <label>
                  Nome do modelo
                  <input
                    name="name"
                    required
                    maxLength={120}
                    placeholder="Ex. Loja de teste"
                  />
                </label>
                <label>
                  Categoria
                  <select name="model">
                    {Object.keys(presets).map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <button className="primary" disabled={busy}>
                  Criar e abrir
                </button>
              </form>
            )}
            {!creating && !internal.length && (
              <div className="platform-empty">
                <Layers3 />
                <p>
                  Crie um modelo para testar a configuração de um novo negócio.
                  Ele começa sem registros.
                </p>
              </div>
            )}
            {internal.map((o) => (
              <div className="request-row flex between wrap" key={o.id}>
                <div>
                  <b>{o.name}</b>
                  <small>{o.sector}</small>
                </div>
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => enter("open", undefined, o.id)}
                >
                  Abrir modelo <ArrowUpRight />
                </button>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
