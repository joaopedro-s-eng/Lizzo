"use client";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import {
  Search,
  ChevronDown,
  ChevronRight,
  PanelLeft,
  Bell,
  Plus,
  Store,
  LogOut,
  RefreshCw,
  LoaderCircle,
  X,
  Check,
  Building2,
  Menu,
  Settings,
  ChevronsUpDown,
  ShieldCheck,
  CheckCircle2,
  TriangleAlert,
} from "lucide-react";
import {
  period,
  warnings,
  label,
  operational,
  actions,
  type Session,
  type Range,
} from "@/lib/business";
import {
  useUI,
  UIContext,
  SymbolIcon,
  OrgLogo,
  initials,
  post,
  parse,
  type Result,
  type Body,
  type DialogState,
  Dialog,
  EntryIcon,
  NoData,
} from "./ui";
import Dashboard from "./dashboard";
import { ReviewPanel, ReviewDialog } from "./homologacao";
import { FlaskConical } from "lucide-react";
import { Records, FormDialog, Details, AskAI } from "./records";
import { Admin, Configuration, Access, AdminDialog } from "./admin";

function SearchBox() {
  const { s, show, go } = useUI();
  const [query, set] = useState("");
  const term = query.trim().toLocaleLowerCase("pt-BR");
  const pages = [
    "home",
    ...operational(s.org.config),
    ...(s.org.config.enabled.includes("reports") ? ["reports"] : []),
    ...(s.org.founder ? ["admin", "settings", "access"] : []),
  ].filter((k) => label(s.org.config, k).toLowerCase().includes(term));
  const list = s.entries
    .filter((e) =>
      [e.name, e.category, e.sku, e.gtin, e.brand, e.email, e.phone, e.notes]
        .join(" ")
        .toLowerCase()
        .includes(term),
    )
    .slice(0, 12);
  return (
    <Dialog title="Buscar na empresa">
      <label className="search-field">
        <Search />
        <input
          autoFocus
          value={query}
          onChange={(e) => set(e.target.value)}
          placeholder="Buscar vendas, produtos, clientes…"
        />
      </label>
      <div className="choices">
        {pages.slice(0, 5).map((k) => (
          <button key={k} onClick={() => go(k)}>
            <SymbolIcon k={k} />
            {label(s.org.config, k)}
          </button>
        ))}
        {list.map((r) => (
          <button key={r.id} onClick={() => show({ type: "detail", item: r })}>
            <EntryIcon e={r} />
            <span>
              {r.name}
              <small>{label(s.org.config, r.kind)}</small>
            </span>
          </button>
        ))}
        {!pages.length && !list.length && <NoData />}
      </div>
    </Dialog>
  );
}

function GlobalDialog({ m }: { m: DialogState }) {
  const { s, show } = useUI();
  const c = s.org.config;
  if (m.type === "review" && s.org.founder) return <ReviewDialog id={m.key!} />;
  if (m.type === "search") return <SearchBox />;
  if (m.type === "new") {
    const mods = operational(c);
    return (
      <Dialog title="Novo registro">
        <div className="choices">
          {mods.map((k) => (
            <button key={k} onClick={() => show({ type: "form", kind: k })}>
              <SymbolIcon k={k} />
              {actions[k] || "Adicionar em " + label(c, k)}
              <ChevronRight />
            </button>
          ))}
          {!mods.length && <NoData title="Nenhum módulo de cadastro ativo" />}
        </div>
      </Dialog>
    );
  }
  if (m.type === "alerts") {
    const alerts = warnings(s.entries, c);
    return (
      <Dialog title="Notificações">
        <div className="choices">
          {alerts.map(({ e, info }, k) => (
            <button key={k} onClick={() => show({ type: "detail", item: e })}>
              <EntryIcon e={e} />
              <span>
                {e.name}
                <small>{info}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
          {!alerts.length && <NoData title="Tudo em dia" />}
        </div>
      </Dialog>
    );
  }
  if (m.type === "form") return <FormDialog kind={m.kind!} item={m.item} />;
  if (m.type === "detail") return <Details item={m.item!} />;
  return <AdminDialog m={m} />;
}

export default function Workspace() {
  const [s, set] = useState<Session>(),
    [page, setPage] = useState("home"),
    [m, setM] = useState<DialogState | null>(null),
    [range, setRange] = useState<Range>(() => period(30));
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
    localStorage.setItem("nexo-active", session.org.id);
  }
  useEffect(() => {
    if (s) document.title = s.org.config.name + " · Homologação";
  }, [s]);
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
      const id = localStorage.getItem("nexo-active");
      let r = await fetch("/api" + (id ? "?id=" + id : ""));
      if (r.status === 403) r = await fetch("/api");
      if (!current) return;
      if (r.status === 401) {
        location.reload();
        return;
      }
      const value = await parse<Session>(r);
      if (current) adopt(value);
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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !m && s) {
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
  }, [s, m]);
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
  useEffect(() => {
    if (!s) return;
    const active = s;
    let cancelled = false;
    async function check() {
      if (document.hidden || cancelled) return;
      try {
        const r = await fetch("/api?id=" + active.org.id + "&access=1", {
          cache: "no-store",
        });
        if (cancelled) return;
        if (r.status === 401 || r.status === 403 || r.redirected) {
          location.replace("/");
          return;
        }
        if (!r.ok) return;
        const next = (await r.json()) as {
          account: string;
          founder: boolean;
          enabled: string[];
        };
        if (
          !cancelled &&
          (next.account !== active.account ||
            next.founder !== active.org.founder ||
            JSON.stringify(next.enabled) !==
              JSON.stringify(active.org.config.enabled))
        )
          location.reload();
      } catch {
        /* The API still checks authorization for every operation. */
      }
    }
    const timer = setInterval(check, 30000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, [s]);
  if (!s)
    return (
      <div className="gate">
        <div className="stack">
          <div className="wordmark">
            <OrgLogo image="" id="" />
            Lizzo
          </div>
          {!ready ? (
            <LoaderCircle className="spin" />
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
              <button onClick={endSession}>Trocar conta</button>
            </>
          )}
        </div>
      </div>
    );
  const c = s.org.config,
    founder = s.org.founder;
  const can = (k: string) => c.enabled.includes(k);
  const visible = [
    "home",
    ...operational(c),
    ...(can("reports") ? ["reports"] : []),
    ...(can("ai") ? ["ai"] : []),
    ...(founder ? ["admin", "settings", "access", "review"] : []),
  ];
  const key = visible.includes(page)
    ? page
    : page === "moves" && can("stock")
      ? "moves"
      : "home";
  const nav = (k: string) => (
    <button
      key={k}
      title={label(c, k)}
      className={
        "navitem " +
        (key === k || (key === "moves" && k === "stock") ? "active" : "")
      }
      onClick={() => go(k)}
    >
      <SymbolIcon k={k} />
      <span>{label(c, k)}</span>
    </button>
  );
  const extra = c.custom.filter((x) => can(x.key));
  const counts = warnings(s.entries, c);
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
      >
        {mobile && (
          <button
            className="scrim"
            aria-label="Fechar navegação"
            onClick={() => setMobile(false)}
          />
        )}
        <aside>
          <button className="wordmark" onClick={() => go("home")}>
            <OrgLogo image={c.logo} id={s.org.id} />
            <span>{c.brand}</span>
          </button>
          <div className="relative popover-area org-switch">
            <button
              className="org-button"
              aria-label="Trocar empresa"
              onClick={() => setMenu(menu === "org" ? "" : "org")}
            >
              <span className="store">
                <Store />
              </span>
              <span className="org-text">
                <b>{c.name}</b>
                <small>{s.org.demo ? "Demonstração" : c.sector}</small>
              </span>
              <ChevronsUpDown />
            </button>
            {menu === "org" && (
              <div className="pop org-pop">
                <small>Empresas</small>
                {s.companies.map((o) => (
                  <button key={o.id} onClick={() => openOrg(o.id)}>
                    <Building2 />
                    <span>{o.config.name}</span>
                    {s.org.id === o.id && <Check />}
                  </button>
                ))}
                {founder && (
                  <button onClick={() => show({ type: "create" })}>
                    <Plus />
                    Nova empresa
                  </button>
                )}
              </div>
            )}
          </div>
          <nav>
            <div className="nav-group">
              <small>Principal</small>
              {nav("home")}
              {["sales", "finance", "stock", "delivery", "calendar", "kitchen"]
                .filter(can)
                .map(nav)}
            </div>
            {["clients", "suppliers", "staff", "reports", "ai"].some(can) && (
              <div className="nav-group">
                <small>Gestão</small>
                {["clients", "suppliers", "staff", "reports", "ai"]
                  .filter(can)
                  .map(nav)}
              </div>
            )}
            {extra.length > 0 && (
              <div className="nav-group">
                <small>Personalizados</small>
                {extra.map((x) => nav(x.key))}
              </div>
            )}
          </nav>
          {founder && (
            <div className="bottom-nav">
              {nav("review")}
              {nav("admin")}
              {nav("settings")}
              {nav("access")}
            </div>
          )}
        </aside>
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
                onClick={() => show({ type: "search" })}
              >
                <Search />
                <span>Buscar no sistema</span>
                <kbd>Ctrl K</kbd>
              </button>
            </div>
            <div className="flex top-right">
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
                aria-label="Notificações"
                onClick={() => show({ type: "alerts" })}
              >
                <Bell />
                {counts.length > 0 && <i />}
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
                    <small>{founder ? "Fundador" : "Colaborador"}</small>
                  </span>
                  <ChevronDown />
                </button>
                {menu === "account" && (
                  <div className="pop user-pop">
                    <small>{s.user}</small>
                    {founder && (
                      <>
                        <button onClick={() => go("settings")}>
                          <Settings />
                          Personalização
                        </button>
                        <button onClick={() => go("access")}>
                          <ShieldCheck />
                          Acessos
                        </button>
                      </>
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
          <div className="trial-bar">
            <div>
              <FlaskConical />
              <b>Homologação</b>
              <span>
                Use apenas dados fictícios. Não há cobranças nem emissão fiscal.
              </span>
            </div>
            {founder && key !== "review" && (
              <button onClick={() => go("review")}>Ver roteiro</button>
            )}
          </div>
          <main key={s.org.id + key}>
            {key === "home" || key === "reports" ? (
              <Dashboard report={key === "reports"} />
            ) : key === "admin" ? (
              <Admin />
            ) : key === "review" ? (
              <ReviewPanel />
            ) : key === "settings" ? (
              <Configuration />
            ) : key === "access" ? (
              <Access />
            ) : key === "ai" ? (
              <AskAI />
            ) : (
              <Records kind={key} />
            )}
          </main>
        </div>
        {m && <GlobalDialog m={m} />}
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
import { createPortal } from "react-dom";
function DialogError({ text, close }: { text: string; close: () => void }) {
  const target = document.querySelector("dialog .dialog-head");
  if (!target) return null;
  return createPortal(
    <div className="dialog-error" role="alert">
      {text}
      <button type="button" onClick={close}>
        <X />
      </button>
    </div>,
    target,
  );
}
