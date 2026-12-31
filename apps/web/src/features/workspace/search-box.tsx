"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { canConfigure } from "@lizzo/domain/companies/permissions";
import {
  hasFeature,
  label,
  operational,
} from "@lizzo/domain/companies/modules";
import { useUI } from "../../shared/context/workspace";
import { SymbolIcon } from "../../shared/ui/icons";
import { Dialog } from "../../shared/ui/dialog";
import { EntryIcon } from "../../shared/ui/entry";
import { NoData } from "../../shared/ui/fields";

export function SearchBox() {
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
