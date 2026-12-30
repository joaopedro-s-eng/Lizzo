"use client";
import {
  Gate,
  Team,
  StaffDialog,
  PersonalSettings,
  seatAction,
} from "./operators";
import { layouts, appearanceFor } from "@/lib/business";
import {
  useState,
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import {
  Search,
  ChevronDown,
  ChevronRight,
  PanelLeft,
  Bell,
  Plus,
  Store,
  LogOut,
  UserRound,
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
  canConfigure,
  canManageCatalog,
  hasFeature,
  period,
  warnings,
  label,
  operational,
  actions,
  type Session,
  type Platform,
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
import { lazy, Suspense } from "react";
import { canCheckout } from "@/lib/checkout";
const Checkout = lazy(() => import("./checkout"));
const Labels = lazy(() => import("./labels"));
import { PlatformHome } from "./platform";
import { ProfileDialog } from "./profile";
import { ThemePicker } from "./theme";
import { FlaskConical } from "lucide-react";
import { ChatPopup } from "./wa-desk";
import { SupportChat, AdminChat } from "./support-chat";
import { CreditDesk, Records, FormDialog, Details, AskAI } from "./records";
import { TransferDialog } from "./transfer";
import { UnitsDialog, PromotionsDialog } from "./store-catalogs";
import { ReceiveDialog } from "./receive";
import { Till, TillDialog, Variants, LogoDialog } from "./pos";
import { Admin, Configuration, Access, AdminDialog } from "./admin";

function SearchBox() {
  const { s, show, go } = useUI();
  const [query, set] = useState("");
  const term = query.trim().toLocaleLowerCase("pt-BR");
  const pages = [
    "home",
    ...operational(s.org.config),
    ...(s.org.manager || s.platformAdmin ? ["chat"] : []),
    ...(hasFeature(s.org.config, "till") &&
    s.org.config.enabled.includes("finance")
      ? ["till"]
      : []),
    ...(s.org.config.enabled.includes("reports") ? ["reports"] : []),
    ...(s.org.founder ? ["admin"] : []),
    ...(canConfigure(s.org) ? ["settings"] : []),
    ...(s.org.manager || (s.org.founder && !s.org.demo) ? ["access"] : []),
  ].filter((k) => label(s.org.config, k).toLowerCase().includes(term));
  const list = s.entries
    .filter((e) =>
      [
        e.name,
        e.category,
        e.sku,
        e.gtin,
        e.brand,
        e.documentNo,
        e.method,
        e.credit ? "Fiado" : "",
        e.email,
        e.phone,
        e.notes,
      ]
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

const temporaryReads = new Map<string, string>();
function subscribeReads(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("lizzo-read", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("lizzo-read", refresh);
  };
}
function useNotifications(s?: Session) {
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

function GlobalDialog({
  m,
  notifications,
}: {
  m: DialogState;
  notifications: ReturnType<typeof useNotifications>;
}) {
  const { s, show } = useUI();
  const c = s.org.config;
  if (m.type === "transfer" && s.org.manager)
    return <TransferDialog key={s.org.id} />;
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
    const { alerts, mark, unread } = notifications;
    return (
      <Dialog title="Notificações">
        {!!alerts.length && (
          <div className="flex between wrap">
            <small role="status">
              {unread
                ? unread === 1
                  ? "1 não lida"
                  : unread + " não lidas"
                : "Todas as notificações foram lidas"}
            </small>
            {unread > 0 && (
              <button className="text-link" onClick={() => mark()}>
                <Check /> Marcar todas como lidas
              </button>
            )}
          </div>
        )}
        <div className="choices">
          {alerts.map(({ e, info, id, unread: pending }) => (
            <button
              key={id}
              onClick={() => {
                if (pending) mark(id);
                show({ type: "detail", item: e });
              }}
            >
              <EntryIcon e={e} />
              <span>
                {e.name}
                <small>{info}</small>
              </span>
              {pending && (
                <i className="unread-alert" role="img" aria-label="Não lida" />
              )}
              <ChevronRight />
            </button>
          ))}
          {!alerts.length && <NoData title="Tudo em dia" />}
        </div>
      </Dialog>
    );
  }
  if (
    m.type === "credit" &&
    ["sales", "finance", "clients"].every((k) => c.enabled.includes(k))
  )
    return <CreditDesk />;
  if (
    m.type === "receive" &&
    c.enabled.includes("stock") &&
    hasFeature(c, "receive")
  )
    return <ReceiveDialog item={m.item} />;
  if (
    m.type === "labels" &&
    c.enabled.includes("stock") &&
    hasFeature(c, "labels")
  )
    return (
      <Suspense
        fallback={<Dialog title="Etiquetas">Carregando editor…</Dialog>}
      >
        <Labels item={m.item} />
      </Suspense>
    );
  if (m.type === "checkout" && canCheckout(s))
    return (
      <Suspense fallback={<Dialog title="Frente de caixa">Carregando…</Dialog>}>
        <Checkout initialRegister={m.key} item={m.item} />
      </Suspense>
    );
  if (m.type === "variants") return <Variants item={m.item!} />;
  if (
    m.type === "units" &&
    c.enabled.includes("stock") &&
    canManageCatalog(s.org, "stock")
  )
    return <UnitsDialog />;
  if (
    m.type === "promotions" &&
    canManageCatalog(s.org, "sales") &&
    c.enabled.includes("sales") &&
    hasFeature(c, "discount")
  )
    return <PromotionsDialog />;
  if (m.type === "logo") return <LogoDialog />;
  if (["protect", "seat", "register"].includes(m.type))
    return (
      <StaffDialog
        type={m.type}
        id={m.key}
        employee={m.item?.id}
        preset={m.kind}
      />
    );
  if (m.type === "till") return <TillDialog action={m.kind!} initial={m.key} />;
  if (m.type === "form") return <FormDialog kind={m.kind!} item={m.item} />;
  if (m.type === "detail") return <Details key={m.item!.id} item={m.item!} />;
  return <AdminDialog m={m} />;
}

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
        const next = (await r.json()) as {
          account: string;
          operator?: string;
          founder: boolean;
          manager: boolean;
          supportUntil: number | null;
          enabled: string[];
        };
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
      : s.org.config,
    founder = s.org.founder,
    editable = canConfigure(s.org),
    canManage = (founder && !s.org.demo) || s.org.manager;
  const can = (k: string) => c.enabled.includes(k);
  const visible = [
    "home",
    ...operational(c),
    ...(can("finance") && hasFeature(c, "till") ? ["till"] : []),
    ...(can("reports") ? ["reports"] : []),
    ...(can("ai") ? ["ai"] : []),
    ...(founder ? ["admin"] : []),
    ...(editable || s.operator ? ["settings"] : []),
    ...(s.org.manager ? ["profiles"] : []),
    ...(canManage ? ["access"] : []),
    ...(s.org.manager || s.platformAdmin ? ["chat"] : []),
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
        (key === k ||
        (key === "profiles" && k === "staff") ||
        (key === "moves" && k === "stock")
          ? "active"
          : "")
      }
      onClick={() => go(k)}
    >
      <SymbolIcon k={k} />
      <span>{label(c, k)}</span>
    </button>
  );
  const extra = c.custom.filter((x) => can(x.key));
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
                <small>{s.org.demo ? "Ambiente interno" : c.sector}</small>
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
                    Novo modelo
                  </button>
                )}
              </div>
            )}
          </div>
          <nav>
            <div className="nav-group">
              <small>Principal</small>
              {nav("home")}
              {s.org.manager && !can("staff") && nav("profiles")}
              {(s.org.manager || s.platformAdmin) && nav("chat")}
              {[
                "sales",
                "till",
                "finance",
                "stock",
                "delivery",
                "calendar",
                "kitchen",
              ]
                .filter((k) => visible.includes(k))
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
          {(editable || s.operator) && (
            <div className="bottom-nav">
              {founder && nav("admin")}
              {nav("settings")}
              {canManage && nav("access")}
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
            {key === "home" || key === "reports" ? (
              <Dashboard report={key === "reports"} />
            ) : key === "chat" ? (
              s.platformAdmin ? (
                <AdminChat
                  key={messageChat}
                  company={
                    messageChat || (s.org.founder ? undefined : s.org.id)
                  }
                />
              ) : (
                <SupportChat key={s.org.id} id={s.org.id} />
              )
            ) : key === "till" ? (
              <Till />
            ) : key === "admin" ? (
              <Admin />
            ) : key === "profiles" ? (
              <Team />
            ) : key === "settings" ? (
              s.operator ? (
                <PersonalSettings />
              ) : (
                <Configuration key={s.revision} />
              )
            ) : key === "access" ? (
              <Access />
            ) : key === "ai" ? (
              <AskAI />
            ) : (
              <Records kind={key} />
            )}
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
