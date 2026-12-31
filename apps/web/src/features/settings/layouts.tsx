"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import type { Config, Appearance } from "@lizzo/contracts/companies/config";
import { appearanceFor } from "@lizzo/domain/companies/appearance";
import { layouts } from "@lizzo/contracts/companies/layouts";
import { useUI } from "../../shared/context/workspace";

export function Layouts({
  config,
  change,
}: {
  config?: Config;
  change?: (next: Partial<Config>) => void;
}) {
  const { s } = useUI();
  const personal = !change;
  const [local, setLocal] = useState(
    s.operator?.layout || s.org.config.layout || "original",
  );
  const [draft, setDraft] = useState<Appearance>(
    s.operator?.appearance || {
      ...(s.operator?.layout
        ? appearanceFor(local)
        : (s.org.config.appearance ?? appearanceFor(local))),
      accent: s.operator?.layout ? layouts[local].color : s.org.config.accent,
    },
  );
  const current = config?.layout || (config ? "original" : local);
  const visual = config
    ? {
        ...(config.appearance ?? appearanceFor(current)),
        accent: config.accent,
      }
    : draft;
  const { save, busy } = useUI();
  function update(next: Partial<Appearance>, layout = current) {
    const appearance = { ...visual, ...next };
    if (change)
      change({
        appearance,
        layout,
        accent: appearance.accent,
        ...(layout !== current ? { compact: layout === "graphite" } : {}),
      });
    else {
      setLocal(layout);
      setDraft(appearance);
    }
  }
  return (
    <section className="card staff-panel stack">
      <h2>Modelos de layout</h2>
      <p>
        {personal
          ? "Escolha um visual para o seu perfil."
          : "Escolha o padrão da empresa e salve as alterações. Cada operador pode escolher outro visual."}
      </p>
      <div className="layout-choices">
        {(Object.keys(layouts) as (keyof typeof layouts)[]).map((key) => {
          const item = layouts[key];
          return (
            <button
              key={key}
              aria-pressed={current === key}
              onClick={() => {
                update(appearanceFor(key), key);
              }}
            >
              <span
                className={"layout-sample sample-" + key}
                style={{ color: item.color }}
              >
                <i />
                <i />
                <i />
                <i />
              </span>
              <strong>
                {item.label} {key === current && <Check />}
              </strong>
              <small>{item.note}</small>
            </button>
          );
        })}
      </div>
      <div className="visual-edit">
        <div className="stack">
          <h3>Personalize o layout</h3>
          <label>
            Posição do menu
            <select
              value={visual.menu}
              onChange={(e) =>
                update({ menu: e.target.value as Appearance["menu"] })
              }
            >
              <option value="left">À esquerda</option>
              <option value="right">À direita</option>
              <option value="top">No topo</option>
            </select>
          </label>
          <label>
            Posição dos botões de ação
            <select
              value={visual.actions}
              onChange={(e) =>
                update({ actions: e.target.value as Appearance["actions"] })
              }
            >
              <option value="start">À esquerda do título</option>
              <option value="end">À direita do título</option>
              <option value="below">Abaixo do título</option>
            </select>
          </label>
          <label>
            Formato dos botões
            <select
              value={visual.shape}
              onChange={(e) =>
                update({ shape: e.target.value as Appearance["shape"] })
              }
            >
              <option value="square">Reto</option>
              <option value="round">Arredondado</option>
              <option value="pill">Pílula</option>
            </select>
          </label>
          <label>
            Cor dos botões
            <input
              type="color"
              value={visual.accent}
              onChange={(e) => update({ accent: e.target.value })}
            />
          </label>
          <small>
            No celular, o menu recolhível e os botões se adaptam ao espaço
            disponível.
          </small>
        </div>
        <div
          className="preview-window"
          data-menu={visual.menu}
          style={{ color: visual.accent }}
          aria-label="Prévia do layout"
        >
          <div className="preview-nav">
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="preview-content">
            <div className="preview-bar" data-actions={visual.actions}>
              <b>Vendas</b>
              <span
                style={{
                  borderRadius: { square: 2, round: 9, pill: 28 }[visual.shape],
                  background: visual.accent,
                  color:
                    parseInt(visual.accent.slice(1, 3), 16) * 0.299 +
                      parseInt(visual.accent.slice(3, 5), 16) * 0.587 +
                      parseInt(visual.accent.slice(5), 16) * 0.114 >
                    155
                      ? "#14212e"
                      : "white",
                }}
              >
                + Nova venda
              </span>
            </div>
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>
      {personal && (
        <button
          disabled={busy}
          className="primary"
          onClick={() =>
            save(
              "layout",
              { layout: local, appearance: visual },
              "Personalização salva para o seu perfil.",
            ).catch(() => {})
          }
        >
          Salvar meu layout
        </button>
      )}
    </section>
  );
}
