"use client";

import { CatalogActions } from "./store-catalogs";
import { Billing } from "../billing/billing";
import { Layouts } from "./layouts";
import { Security } from "../team/security";
import {
  functions,
  supportScopes,
  modules,
  options,
} from "@lizzo/contracts/companies/modules";
import { useState } from "react";
import {
  Plus,
  Check,
  ShieldCheck,
  Paintbrush,
  Layers,
  Pencil,
  Database,
} from "lucide-react";
import type { Config } from "@lizzo/contracts/companies/config";
import { label } from "@lizzo/domain/companies/modules";
import { Upload, Toggle } from "../../shared/ui/fields";
import { SymbolIcon } from "../../shared/ui/icons";
import { useUI } from "../../shared/context/workspace";
import { NewModule } from "./custom-module";

export function Configuration() {
  const { s, save, busy, go, show } = useUI(),
    [c, set] = useState(s.org.config);
  const [tab, select] = useState("modules");
  const [custom, newCustom] = useState(false),
    [editing, edit] = useState("");
  const change = (v: Partial<Config>) =>
    set((previous) => ({ ...previous, ...v }));
  const changed = JSON.stringify(c) !== JSON.stringify(s.org.config);
  const toggle = (k: string, on: boolean) => {
    const next = new Set(c.enabled);
    if (on) {
      next.add(k);
      if (k === "expiry") next.add("stock");
      if (k === "commission") {
        next.add("sales");
        next.add("staff");
      }
    } else {
      next.delete(k);
      if (k === "stock") next.delete("expiry");
      if (k === "staff" || k === "sales") next.delete("commission");
    }
    change({ enabled: [...next] });
  };
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Configurações</h1>
          <p>
            {s.org.manager
              ? "Todos os módulos de gestão estão incluídos. Escolha o que usar em "
              : "Ajuste o sistema de "}
            {s.org.config.name}.
          </p>
        </div>
        <button
          className="primary"
          disabled={
            busy ||
            tab === "billing" ||
            tab === "security" ||
            !changed ||
            !c.name.trim() ||
            !c.brand.trim() ||
            !c.sector.trim()
          }
          onClick={() =>
            save("configure", { config: c }, "Configuração aplicada.").catch(
              () => {},
            )
          }
        >
          <Check />
          Salvar alterações
        </button>
      </div>
      <div className="tab-buttons">
        <button
          className={tab === "modules" ? "selected" : ""}
          onClick={() => select("modules")}
        >
          <Layers />
          Módulos
        </button>
        <button
          className={tab === "layouts" ? "selected" : ""}
          onClick={() => select("layouts")}
        >
          Personalização
        </button>
        {s.org.manager && (
          <button
            disabled={changed || busy}
            onClick={() => show({ type: "transfer" })}
          >
            <Database /> Importar e exportar
          </button>
        )}
        <button
          className={tab === "security" ? "selected" : ""}
          onClick={() => select("security")}
        >
          <ShieldCheck />
          Segurança
        </button>
        <button
          className={tab === "features" ? "selected" : ""}
          onClick={() => select("features")}
        >
          Funções do PDV
        </button>
        {s.org.manager && (
          <button
            className={tab === "support" ? "selected" : ""}
            onClick={() => select("support")}
          >
            Limites do suporte
          </button>
        )}
        <button
          className={tab === "brand" ? "selected" : ""}
          onClick={() => select("brand")}
        >
          <Paintbrush />
          Identidade visual
        </button>
        {s.org.manager && (
          <button
            className={tab === "billing" ? "selected" : ""}
            onClick={() => select("billing")}
          >
            Assinatura e pagamentos
          </button>
        )}
        {(s.org.manager || (s.org.founder && !s.org.demo)) && (
          <button onClick={() => go("access")}>
            <ShieldCheck />
            Acessos
          </button>
        )}
      </div>
      {!s.org.founder &&
        s.org.config.enabled.some((key) => !c.enabled.includes(key)) && (
          <p className="config-warning" role="status">
            Ao salvar, os módulos desativados sairão também dos acessos e
            convites da equipe. Para estornar vendas vinculadas, pode ser
            preciso reativá-los. Os registros serão preservados.
          </p>
        )}
      {tab === "billing" && s.org.manager ? (
        <Billing />
      ) : tab === "security" ? (
        <Security />
      ) : tab === "layouts" ? (
        <Layouts config={c} change={change} />
      ) : tab === "features" || tab === "support" ? (
        <section className="card stack config-card">
          <h2>
            {tab === "features"
              ? "Funções da empresa"
              : "O que o suporte pode alterar"}
          </h2>
          <p>
            {tab === "features"
              ? "Cada função depende do módulo correspondente. Os dados existentes são preservados."
              : "Somente o titular define estes limites. O suporte continua precisando de autorização temporária em Acessos. A leitura dos módulos ativos permanece disponível durante a autorização. Operações vinculadas exigem todas as permissões envolvidas."}
          </p>
          {tab === "features" && (
            <div className="flex wrap">
              <CatalogActions disabled={changed} />
              {changed && (
                <small>Salve as alterações antes de abrir os cadastros.</small>
              )}
            </div>
          )}
          {Object.entries(tab === "features" ? functions : supportScopes).map(
            ([k, name]) => {
              const key = tab === "features" ? "disabled" : "supportBlocked";
              const off = c[key] ?? [];
              return (
                <label className="pos-option" key={k}>
                  <span>{name}</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={!off.includes(k)}
                    onChange={(e) =>
                      change({
                        [key]: e.target.checked
                          ? off.filter((v) => v !== k)
                          : [...off, k],
                      })
                    }
                  />
                </label>
              );
            },
          )}
        </section>
      ) : tab === "modules" ? (
        <>
          <div className="flex between wrap subhead">
            <small>
              {c.enabled.length} ativos · Desativar preserva os registros do
              módulo.
            </small>
            <button className="outline" onClick={() => newCustom(true)}>
              <Plus />
              Criar módulo
            </button>
          </div>
          <section className="module-grid">
            {[...options, ...c.custom.map((m) => m.key)].map((k) => (
              <div className="card module-card stack" key={k}>
                <div className="flex between">
                  <span className="record-icon">
                    <SymbolIcon k={k} />
                  </span>
                  <Toggle
                    checked={c.enabled.includes(k)}
                    change={(v) => toggle(k, v)}
                    description={label(c, k)}
                  />
                </div>
                <div>
                  {editing === k ? (
                    <div className="flex">
                      <input
                        aria-label="Nome do módulo"
                        value={c.names[k] ?? label(c, k)}
                        maxLength={60}
                        onChange={(e) =>
                          change({ names: { ...c.names, [k]: e.target.value } })
                        }
                      />
                      <button
                        className="icon"
                        disabled={!c.names[k]?.trim()}
                        onClick={() => edit("")}
                      >
                        <Check />
                      </button>
                    </div>
                  ) : (
                    <div className="flex">
                      <h3>{label(c, k)}</h3>
                      <button
                        className="icon tiny"
                        title="Renomear"
                        onClick={() => edit(k)}
                      >
                        <Pencil />
                      </button>
                    </div>
                  )}
                  <p>
                    {modules[k as keyof typeof modules]?.[1] ||
                      "Cadastro personalizado · " +
                        c.custom
                          .find((m) => m.key === k)
                          ?.fields.map((f) => f.label)
                          .join(", ")}
                  </p>
                  {k === "ai" && !s.hasAI && (
                    <small>
                      Incluído no catálogo. Consultas de IA ainda indisponíveis.
                    </small>
                  )}
                  {k === "commission" && <small>Usa Vendas e Equipe.</small>}
                  {k === "expiry" && <small>Usa Estoque.</small>}
                </div>
              </div>
            ))}
          </section>
          {custom && (
            <NewModule
              close={() => newCustom(false)}
              add={(m) => {
                change({
                  custom: [...c.custom, m],
                  enabled: [...c.enabled, m.key],
                });
                newCustom(false);
              }}
            />
          )}
        </>
      ) : (
        <div className="card stack config-card">
          <h2>Empresa e marca</h2>
          <div className="field-grid">
            {(["name", "sector", "brand"] as const).map((k, i) => (
              <label key={k}>
                {
                  [
                    "Nome da empresa",
                    "Categoria de negócio",
                    "Marca do sistema",
                  ][i]
                }
                <input
                  maxLength={70}
                  required
                  value={c[k]}
                  onChange={(e) => change({ [k]: e.target.value })}
                />
              </label>
            ))}
            {s.org.manager && (
              <label className="span">
                Conta para receber Pix
                <select
                  value={c.pixAccount ?? ""}
                  onChange={(e) =>
                    change({ pixAccount: e.target.value || undefined })
                  }
                >
                  <option value="">Selecione uma conta da empresa</option>
                  {s.pixOptions?.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <small>
                  {s.pixMode === "test"
                    ? "Simulador local. Nenhuma transferência real."
                    : !s.pixOptions?.length
                      ? "Nenhuma integração cadastrada. Vincule o banco da empresa no servidor."
                      : "O caixa consulta o crédito na conta selecionada."}
                </small>
              </label>
            )}
            {(["taxId", "stateId", "address"] as const).map((k, i) => (
              <label key={k} className={i === 2 ? "span" : ""}>
                {
                  [
                    "CNPJ no comprovante",
                    "Inscrição estadual",
                    "Endereço no comprovante",
                  ][i]
                }
                <input
                  maxLength={[20, 25, 120][i]}
                  value={c.receiptInfo?.[k] ?? ""}
                  onChange={(e) =>
                    change({
                      receiptInfo: {
                        taxId: "",
                        stateId: "",
                        address: "",
                        ...c.receiptInfo,
                        [k]: e.target.value,
                      },
                    })
                  }
                />
              </label>
            ))}
            <label>
              Cor principal
              <div className="flex color-choice">
                <input
                  type="color"
                  value={c.accent}
                  onChange={(e) => change({ accent: e.target.value })}
                />
                <b>{c.accent.toUpperCase()}</b>
              </div>
            </label>
            <Upload
              image={c.logo}
              setImage={(logo) => change({ logo })}
              description="Enviar logotipo"
            />
            <div className="span flex between">
              <span>Espaçamento compacto</span>
              <Toggle
                checked={c.compact}
                change={(compact) => change({ compact })}
                description="Espaçamento compacto"
              />
            </div>
          </div>
        </div>
      )}
      {changed && (
        <div className="save-strip flex between">
          <span>Alterações pendentes</span>
          <div className="flex">
            <button
              onClick={() => {
                set(s.org.config);
                edit("");
              }}
            >
              Descartar
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                save(
                  "configure",
                  { config: c },
                  "Configuração aplicada.",
                ).catch(() => {})
              }
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
