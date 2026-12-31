import { Building2, Check, ChevronsUpDown, Plus, Store } from "lucide-react";
import type { Session } from "@lizzo/contracts/workspace/session";
import { canConfigure } from "@lizzo/domain/companies/permissions";
import {
  hasFeature,
  label,
  operational,
} from "@lizzo/domain/companies/modules";
import { useUI } from "../../shared/context/workspace";
import { SymbolIcon, OrgLogo } from "../../shared/ui/icons";

// Ocultar atalhos evita navegação inválida. A API decide se cada operação é permitida.
export function navigationFor(s: Session, page: string) {
  const c = s.org.config,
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

  return { key, visible, founder, editable, canManage };
}

type NavigationProps = {
  navigation: ReturnType<typeof navigationFor>;
  menu: string;
  setMenu: (name: string) => void;
};
export function Navigation({ navigation, menu, setMenu }: NavigationProps) {
  const { s, go, openOrg, show } = useUI();
  const c = s.org.config;
  const { key, visible, founder, editable, canManage } = navigation;
  const can = (k: string) => c.enabled.includes(k);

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

  return (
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
  );
}
