"use client";

import { Gate, seatAction } from "../team/gate";
import { layouts } from "@lizzo/contracts/companies/layouts";
import { appearanceFor } from "@lizzo/domain/companies/appearance";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import {
  Search,
  ChevronDown,
  PanelLeft,
  Bell,
  LogOut,
  UserRound,
  RefreshCw,
  LoaderCircle,
  X,
  Building2,
  Menu,
  Settings,
  ShieldCheck,
  CheckCircle2,
  TriangleAlert,
  FlaskConical,
} from "lucide-react";

import { period, type Range } from "@lizzo/domain/format/dates";
import type { Session, Platform } from "@lizzo/contracts/workspace/session";
import {
  UIContext,
  type Result,
  type Body,
  type DialogState,
} from "../../shared/context/workspace";
import { OrgLogo, initials } from "../../shared/ui/icons";
import { post, parse } from "../../shared/http/client";
import { PlatformHome } from "../platform/platform";
import { ProfileDialog } from "../auth/profile";
import { ThemePicker } from "../../shared/theme/theme";
import { ChatPopup } from "../support/chat-popup";
import { useNotifications } from "./use-notifications";
import { GlobalDialog, DialogError } from "./global-dialog";

import { useAccessMonitor } from "./use-access-monitor";
import { navigationFor, Navigation } from "./navigation";
import { WorkspacePage } from "./workspace-page";

export default function Workspace() {
  const [portal, setPortal] = useState<Platform>();
  const [profileOpen, editProfile] = useState(false);
  const [s, set] = useState<Session>(),
    [page, setPage] = useState("home"),
    [m, setM] = useState<DialogState | null>(null),
    [range, setRange] = useState<Range>(() => period(30));
  const notifications = useNotifications(s);
  const [menu, setMenu] = useState(""),
    [mobile, setMobile] = useState(false),
    [collapsed, setCollapsed] = useState(false);
  const [busy, working] = useState(false),
    [ready, setReady] = useState(false);
  const [error, fail] = useState(""),
    [note, setNote] = useState(""),
    [token, setToken] = useState("");
  const lock = useRef(false);

  const [retry, setRetry] = useState(0);
  const [messageChat, openMessage] = useState("");
  const [locked, setLocked] = useState(false);
  const [noCompany, setNoCompany] = useState(false);
  function message(text: string) {
    setNote(text);
  }
  function show(next: DialogState | null) {
    setMenu("");
    fail("");
    setNote("");
    setM(next);
  }
  function go(k: string) {
    setPage(k);
    setMobile(false);
    show(null);
    document.querySelector(".workspace")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }
  function adopt(session: Session) {
    set(session);
    setPortal(undefined);
    if (!session.platformAdmin)
      localStorage.setItem("nexo-active", session.org.id);
  }
  useEffect(() => {
    if (s || portal)
      document.title = s
        ? s.org.config.name + " · Lizzo"
        : "Administração · Lizzo";
  }, [s, portal]);
  function returnToPlatform() {
    if (lock.current) return;
    go("home");
    set(undefined);
    setReady(false);
    setRetry((value) => value + 1);
  }
  async function openOrg(id: string, keep = false) {
    if (lock.current) return;
    working(true);
    lock.current = true;
    fail("");
    setMenu("");
    try {
      const next = await parse<Session>(await fetch("/api?id=" + id));
      adopt(next);
      if (!keep) go("home");
      else {
        show(null);
        message("Dados atualizados.");
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      working(false);
      lock.current = false;
    }
  }
  async function save(
    op: string,
    body: Body,
    notice = "Alterações salvas.",
    close = true,
  ) {
    if (!s || lock.current) throw Error("Aguarde a operação atual.");
    working(true);
    lock.current = true;
    fail("");
    try {
      const next = await post<Result>({
        id: s.org.id,
        revision: s.revision,
        operatorId: s.operator?.id,
        ...body,
        op,
      });
      adopt(next);
      if (op === "create") go("home");
      if (close) setM(null);
      if (notice) message(notice);
      return next;
    } catch (e) {
      fail((e as Error).message);
      throw e;
    } finally {
      working(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    let current = true;
    async function start() {
      const invitation = location.hash.startsWith("#convite=")
        ? location.hash.slice(9)
        : sessionStorage.getItem("nexo-invite");
      if (invitation) {
        sessionStorage.setItem("nexo-invite", invitation);
        history.replaceState(null, "", "/entrar");
        setToken(invitation);
        setReady(true);
        return;
      }
      const preferred = localStorage.getItem("nexo-active");
      const r = await fetch(
        "/api" +
          (preferred ? "?preferred=" + encodeURIComponent(preferred) : ""),
        { cache: "no-store" },
      );
      if (!current) return;
      if (r.status === 423) {
        setLocked(true);
        return;
      }
      if (r.status === 401) {
        location.reload();
        return;
      }
      if (r.status === 403) {
        const detail = (await r.clone().json()) as { code?: string };
        if (detail.code === "NO_COMPANY") {
          if (current) setNoCompany(true);
          return;
        }
      }
      const value = await parse<Session | Platform>(r);
      if (!current) return;
      if ("platform" in value) {
        localStorage.removeItem("nexo-active");

        setPortal(value);
      } else adopt(value);
    }
    start()
      .catch((e) => {
        if (current) fail(e.message);
      })
      .finally(() => {
        if (current) setReady(true);
      });
    return () => {
      current = false;
    };
  }, [retry]);
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !m &&
        !profileOpen &&
        s
      ) {
        e.preventDefault();
        show({ type: "search" });
      }
      if (e.key === "Escape") {
        setMenu("");
        setMobile(false);
      }
    }
    function away(e: MouseEvent) {
      if (!(e.target as HTMLElement).closest(".popover-area")) setMenu("");
    }
    document.addEventListener("keydown", handle);
    document.addEventListener("click", away);
    return () => {
      document.removeEventListener("keydown", handle);
      document.removeEventListener("click", away);
    };
  }, [s, m, profileOpen]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 3200);
    return () => clearTimeout(t);
  }, [note]);
  async function endSession() {
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "x-nexo": "1", "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      if (!res.ok && res.status !== 401) throw Error();
      localStorage.removeItem("nexo-active");
      sessionStorage.removeItem("nexo-invite");
      localStorage.setItem("nexo-account-changed", String(Date.now()));
      set(undefined);
      location.replace("/entrar");
    } catch {
      fail(
        "O logout não foi concluído. Verifique a conexão e tente novamente.",
      );
    }
  }

  useAccessMonitor(s);
  const profileDialog = profileOpen && (
    <ProfileDialog
      close={() => editProfile(false)}
      updated={(person) => {
        if (s)
          set({
            ...s,
            user: person.name,
            representation: person.representation,
          });
        if (portal)
          setPortal({
            ...portal,
            user: person.name,
            representation: person.representation,
          });
      }}
    />
  );
  if (locked) return <Gate logout={endSession} />;
  if (portal)
    return (
      <>
        <PlatformHome
          data={portal}
          refreshed={setPortal}
          open={adopt}
          logout={endSession}
          profile={() => editProfile(true)}
          problem={error}
        />
        {profileDialog}
      </>
    );
  if (!s)
    return (
      <div className="gate">
        {profileDialog}
        <div className="stack">
          <div className="wordmark">
            <OrgLogo image="" id="" />
            Lizzo
          </div>
          <ThemePicker />
          {!ready ? (
            <LoaderCircle className="spin" />
          ) : noCompany ? (
            <>
              <h2>Você entrou no Lizzo</h2>
              <p className="no-company">
                Sua conta ainda não tem uma empresa vinculada. Se você faz parte
                de uma equipe, abra o link de acesso enviado pelo gestor.
              </p>
              <a className="primary" href="/assinar">
                Ver plano Essencial
              </a>
              <button className="outline" onClick={() => editProfile(true)}>
                Meu perfil
              </button>
              <button
                onClick={() => {
                  setNoCompany(false);
                  setReady(false);
                  setRetry((value) => value + 1);
                }}
              >
                Atualizar acesso
              </button>
              <button onClick={endSession}>Trocar conta</button>
            </>
          ) : token ? (
            <>
              <h2>Convite para uma empresa</h2>
              <p>Confirme para vincular esta empresa à sua conta do Lizzo.</p>
              <button
                disabled={busy}
                className="primary"
                onClick={async () => {
                  working(true);
                  try {
                    adopt(await post<Session>({ op: "claim", token }));
                    sessionStorage.removeItem("nexo-invite");
                    setToken("");
                  } catch (e) {
                    if ((e as Error).message.includes("Entre para"))
                      location.reload();
                    else fail((e as Error).message);
                  } finally {
                    working(false);
                  }
                }}
              >
                Aceitar convite
              </button>
              <button
                onClick={() => {
                  sessionStorage.removeItem("nexo-invite");
                  setToken("");
                  fail("");
                  setRetry(retry + 1);
                }}
              >
                Voltar
              </button>
              {!error && <button onClick={endSession}>Trocar conta</button>}
            </>
          ) : (
            <button
              className="outline"
              onClick={() => {
                fail("");
                setRetry(retry + 1);
              }}
            >
              Tentar novamente
            </button>
          )}
          {error && (
            <>
              <a className="primary" href="/assinar">
                Ver plano Essencial
              </a>
              <p className="error">{error}</p>
              <button className="outline" onClick={() => editProfile(true)}>
                Meu perfil
              </button>
              <button onClick={endSession}>Trocar conta</button>
            </>
          )}
        </div>
      </div>
    );
  const choice = s.operator?.layout || s.org.config.layout || "original";
  const c = s.operator?.layout
    ? {
        ...s.org.config,
        accent: s.operator.appearance?.accent || layouts[choice].color,
        compact: choice === "graphite",
      }
    : s.org.config;
  const navigation = navigationFor(s, page);
  const { key, founder, editable, canManage } = navigation;
  const appearance =
    (s.operator?.layout ? s.operator.appearance : c.appearance) ??
    appearanceFor(choice);
  const style = {
    "--brand": c.accent,
    "--brand-ink":
      parseInt(c.accent.slice(1, 3), 16) * 0.299 +
        parseInt(c.accent.slice(3, 5), 16) * 0.587 +
        parseInt(c.accent.slice(5), 16) * 0.114 >
      155
        ? "#17221f"
        : "white",
  } as CSSProperties;
  return (
    <UIContext.Provider
      value={{
        s,
        go,
        show,
        save,
        busy,
        message,
        page: key,
        openOrg,
        range,
        setRange,
      }}
    >
      <div
        className={
          "shell " +
          (collapsed ? "collapsed " : "") +
          (mobile ? "mobile " : "") +
          (c.compact ? "compact" : "")
        }
        style={style}
        data-layout={choice}
        data-menu={appearance.menu}
        data-actions={appearance.actions}
        data-shape={appearance.shape}
      >
        {mobile && (
          <button
            className="scrim"
            aria-label="Fechar navegação"
            onClick={() => setMobile(false)}
          />
        )}

        <Navigation navigation={navigation} menu={menu} setMenu={setMenu} />
        <div className="workspace">
          <header className="top flex between">
            <div className="flex top-left">
              <button
                className="icon desktop"
                aria-label="Recolher menu"
                onClick={() => setCollapsed(!collapsed)}
              >
                <PanelLeft />
              </button>
              <button
                className="icon phone"
                aria-label="Abrir menu"
                onClick={() => setMobile(true)}
              >
                <Menu />
              </button>
              <i />
              <button
                className="search-btn"
                aria-label="Buscar no sistema"
                onClick={() => show({ type: "search" })}
              >
                <Search />
                <span>Buscar no sistema</span>
                <kbd>Ctrl K</kbd>
              </button>
            </div>
            <div className="flex top-right">
              {(s.operator || s.seats) && (
                <button
                  className="outline seat-switch"
                  title="Trocar perfil"
                  onClick={() =>
                    seatAction({ action: "lock" }).catch((e) => fail(e.message))
                  }
                >
                  <UserRound />
                  <span>Trocar perfil</span>
                </button>
              )}
              <ThemePicker />
              <button
                title="Atualizar"
                aria-label="Atualizar"
                className="icon reload"
                onClick={() => openOrg(s.org.id, true)}
                disabled={busy}
              >
                <RefreshCw className={busy ? "spin" : ""} />
              </button>
              <button
                className="icon bell"
                aria-label={
                  notifications.unread
                    ? "Notificações não lidas (" + notifications.unread + ")"
                    : "Notificações"
                }
                onClick={() => show({ type: "alerts" })}
              >
                <Bell />
                {notifications.unread > 0 && <i />}
              </button>
              <i />
              <div className="relative popover-area">
                <button
                  className="user flex"
                  onClick={() => setMenu(menu === "account" ? "" : "account")}
                >
                  <span className="avatar">{initials(s.user)}</span>
                  <span>
                    <b>{s.user}</b>
                    <small>
                      {s.representation ||
                        (s.org.demo
                          ? "Ambiente interno"
                          : founder
                            ? "Modelo interno"
                            : s.org.manager
                              ? "Dono da empresa"
                              : "Colaborador")}
                    </small>
                  </span>
                  <ChevronDown />
                </button>
                {menu === "account" && (
                  <div className="pop user-pop">
                    <small>{s.user}</small>
                    {(s.operator || s.seats) && (
                      <button
                        onClick={() =>
                          seatAction({ action: "lock" }).catch((e) =>
                            fail(e.message),
                          )
                        }
                      >
                        <UserRound />
                        Trocar perfil
                      </button>
                    )}
                    {!s.operator && (
                      <button
                        onClick={() => {
                          setMenu("");
                          editProfile(true);
                        }}
                      >
                        <UserRound />
                        Meu perfil
                      </button>
                    )}
                    {s.platformAdmin && (
                      <button disabled={busy} onClick={returnToPlatform}>
                        <Building2 />
                        Voltar à plataforma
                      </button>
                    )}
                    {editable && (
                      <>
                        <button onClick={() => go("settings")}>
                          <Settings />
                          Configurações
                        </button>
                      </>
                    )}
                    {canManage && (
                      <button onClick={() => go("access")}>
                        <ShieldCheck />
                        Acessos
                      </button>
                    )}
                    <button disabled={busy} onClick={endSession}>
                      <LogOut />
                      Sair
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>
          {profileDialog}
          <div className="trial-bar">
            <div>
              <FlaskConical />
              <b>
                {s.org.supportUntil
                  ? "Suporte autorizado até " +
                    new Date(s.org.supportUntil).toLocaleString("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : founder
                    ? "Ambiente interno"
                    : "Ambiente de testes"}
              </b>
              <span>
                Use apenas dados fictícios. Não há cobranças nem emissão fiscal.
              </span>
            </div>
            {s.platformAdmin && (
              <button disabled={busy} onClick={returnToPlatform}>
                Voltar à plataforma
              </button>
            )}
          </div>
          {(s.org.manager || s.platformAdmin) && (
            <ChatPopup
              key={s.org.id}
              company={s.platformAdmin ? undefined : s.org.id}
              open={(id) => {
                openMessage(id);
                go("chat");
              }}
            />
          )}
          <main key={s.org.id + key}>
            <WorkspacePage messageChat={messageChat} />
          </main>
        </div>
        {m && <GlobalDialog m={m} notifications={notifications} />}
        {!m && (error || note) && (
          <div className={"toast " + (error ? "failure" : "")} role="status">
            {error ? <TriangleAlert /> : <CheckCircle2 />}
            {error || note}
            <button
              onClick={() => {
                fail("");
                setNote("");
              }}
            >
              <X />
            </button>
          </div>
        )}
        {m && error && <DialogError text={error} close={() => fail("")} />}
      </div>
    </UIContext.Provider>
  );
}
