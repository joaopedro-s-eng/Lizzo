"use client";

import { Plus, Copy, Store, Settings2 } from "lucide-react";
import type { Config } from "@lizzo/contracts/companies/config";
import { label } from "@lizzo/domain/companies/modules";
import { photoPath } from "../../shared/media/photo-path";
import { useUI } from "../../shared/context/workspace";

export function Admin() {
  const { s, show, openOrg, go } = useUI();
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Modelos internos</h1>
          <p>Use dados fictícios para testar cada modelo.</p>
        </div>
        <button className="primary" onClick={() => show({ type: "create" })}>
          <Plus />
          Novo modelo
        </button>
      </div>

      <section className="company-grid">
        {s.companies
          .filter((o) => o.founder)
          .map((o) => (
            <div key={o.id} className="card company-card stack">
              <div className="flex">
                <span className="store" style={{ color: o.config.accent }}>
                  {o.config.logo ? (
                    <img alt="" src={photoPath(o.id, o.config.logo)} />
                  ) : (
                    <Store />
                  )}
                </span>
                <span>
                  <h2>{o.config.name}</h2>
                  <small>
                    {o.config.sector}
                    {o.demo ? " · Ambiente interno" : ""}
                  </small>
                </span>
              </div>
              <div className="flex wrap">
                {o.config.enabled.slice(0, 5).map((k) => (
                  <span className="tag" key={k}>
                    {label(o.config, k)}
                  </span>
                ))}
                {o.config.enabled.length > 5 && (
                  <span className="tag">+{o.config.enabled.length - 5}</span>
                )}
                {!o.config.enabled.length && <small>Sem módulos ativos</small>}
              </div>
              <div className="flex wrap">
                <button
                  className="outline"
                  onClick={() => show({ type: "create", key: o.id })}
                >
                  <Copy />
                  Duplicar modelo
                </button>
                {o.id === s.org.id ? (
                  <button className="primary" onClick={() => go("settings")}>
                    <Settings2 />
                    Personalizar
                  </button>
                ) : (
                  <button className="primary" onClick={() => openOrg(o.id)}>
                    Abrir modelo
                  </button>
                )}
              </div>
            </div>
          ))}
      </section>
    </>
  );
}

export function ModuleList({
  config,
  value,
  onChange,
}: {
  config: Config;
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div className="checks">
      {config.enabled.map((k) => (
        <label className="check" key={k}>
          <input
            type="checkbox"
            checked={value.includes(k)}
            onChange={(e) =>
              onChange(
                e.target.checked ? [...value, k] : value.filter((x) => x !== k),
              )
            }
          />
          {label(config, k)}
        </label>
      ))}
    </div>
  );
}
