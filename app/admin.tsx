"use client";
import { CatalogActions } from "./store-catalogs";
import { Billing } from "./billing";
import { Layouts, Security } from "./operators";
import { functions, supportScopes } from "@/lib/business";

import { useState, useEffect, useRef } from "react";
import {
  Plus,
  Copy,
  Check,
  Store,
  ShieldCheck,
  Trash2,
  Settings2,
  Paintbrush,
  Layers,
  UserRoundPlus,
  Pencil,
  ClipboardCopy,
  Database,
} from "lucide-react";
import {
  standard,
  presets,
  modules,
  options,
  type Config,
  type ExtraModule,
  label,
  uid,
  photoPath,
} from "@/lib/business";
import {
  Dialog,
  Field,
  Footer,
  Upload,
  Toggle,
  SymbolIcon,
  useUI,
  type DialogState,
} from "./ui";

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
function ModuleList({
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
const supportActions: Record<string, string> = {
  till: "Movimentação de caixa",
  receive: "Entrada de mercadorias",
  variants: "Criação de grade",
  "support-grant": "Suporte autorizado pelo dono",
  "support-revoke": "Suporte encerrado pelo dono",
  configure: "Configurações alterada",
  sell: "Venda registrada",
  settle: "Recebimento registrado",
  void: "Venda estornada",
  save: "Cadastro salvo",
  archive: "Registro arquivado",
  status: "Situação alterada",
  move: "Estoque movimentado",
};

function SupportAccess({ now }: { now: number }) {
  const { s, show, busy } = useUI();
  if (!s.org.manager || !s.support) return null;
  const { expires, events, founders, activeSlot } = s.support;
  const activeFounder = founders.find((f) => f.slot === activeSlot);
  const active = !!expires && expires > now;
  return (
    <section className="card config-card stack support-card">
      <div className="flex between wrap">
        <h2 className="flex">
          <ShieldCheck />
          Suporte do fundador
        </h2>
        <span className={active ? "badge good" : "badge"}>
          {active ? "Autorizado" : "Sem autorização"}
        </span>
      </div>
      <p>
        {active
          ? (activeFounder
              ? activeFounder.name + " (fundador " + activeFounder.slot + ")"
              : "O fundador autorizado") +
            " pode operar e personalizar esta empresa até " +
            new Date(expires).toLocaleString("pt-BR") +
            "."
          : "Só você pode autorizar um fundador do Lizzo a operar e personalizar sua empresa por 24 horas."}{" "}
        Você pode encerrar o suporte a qualquer momento.
      </p>
      <div>
        <button
          className={active ? "outline" : "primary"}
          disabled={busy}
          onClick={() =>
            show({ type: active ? "support-revoke" : "support-grant" })
          }
        >
          {active ? "Encerrar suporte" : "Autorizar suporte"}
        </button>
      </div>
      {!!events.length && (
        <details>
          <summary>Atividade do fundador e autorizações</summary>
          <small>Últimas 10 alterações registradas nesta empresa.</small>
          {events.map((event) => (
            <div className="member flex between wrap" key={event.revision}>
              <span>
                {supportActions[event.action] ?? "Alteração"}
                {event.slot ? " · Fundador " + event.slot : ""}
                {event.module ? " · " + label(s.org.config, event.module) : ""}
              </span>
              <small>{new Date(event.created).toLocaleString("pt-BR")}</small>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
export function Access() {
  const { s, show } = useUI();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(tick);
  }, []);
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Acessos</h1>
          <p>
            Defina quais módulos cada pessoa pode consultar e operar em{" "}
            {s.org.config.name}.
          </p>
        </div>
        <button className="primary" onClick={() => show({ type: "invite" })}>
          <UserRoundPlus />
          Convidar pessoa
        </button>
      </div>
      <SupportAccess now={now} />
      <section className="card config-card stack">
        <h2>Pessoas com acesso</h2>
        <div className="member flex between">
          <b>{s.user}</b>
          <span className="badge good">
            {s.org.manager ? "Dono da empresa" : "Gestor do modelo"}
          </span>
        </div>
        {s.members.map((m) => (
          <div className="member flex between wrap" key={m.id}>
            <span>
              <b>{m.label}</b>
              <small>
                {m.active
                  ? "Ativo"
                  : m.expires <= now
                    ? "Convite expirado"
                    : "Convite pendente"}{" "}
                ·{" "}
                {
                  m.allowed.filter((k) => s.org.config.enabled.includes(k))
                    .length
                }{" "}
                módulos
              </small>
            </span>
            <div className="flex">
              <button
                className="outline"
                onClick={() => show({ type: "permissions", key: m.id })}
              >
                Permissões
              </button>
              <button
                className="icon"
                aria-label="Remover acesso"
                onClick={() => show({ type: "revoke", key: m.id })}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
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
function NewModule({
  close,
  add,
}: {
  close: () => void;
  add: (m: ExtraModule) => void;
}) {
  const [fields, set] = useState([
    { key: "f-" + uid(), label: "", type: "text" },
  ]);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="dialog stack">
        <h2>Criar módulo personalizado</h2>
        <p>
          Crie um cadastro com campos próprios. Descrição, data e observações já
          estão incluídas.
        </p>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const label = String(
              new FormData(e.currentTarget).get("name"),
            ).trim();
            if (!label) return;
            add({
              key: "mod-" + uid(),
              label,
              fields: fields as ExtraModule["fields"],
            });
          }}
        >
          <Field
            name="name"
            label="Nome do módulo"
            placeholder="Ex. Ordens de serviço"
            required
          />
          {fields.map((f, i) => (
            <div className="flex custom-field" key={f.key}>
              <input
                placeholder="Nome do campo"
                maxLength={80}
                value={f.label}
                required
                onChange={(e) =>
                  set(
                    fields.map((v, k) =>
                      i === k ? { ...v, label: e.target.value } : v,
                    ),
                  )
                }
              />
              <select
                value={f.type}
                onChange={(e) =>
                  set(
                    fields.map((v, k) =>
                      i === k ? { ...v, type: e.target.value } : v,
                    ),
                  )
                }
              >
                {Object.entries({
                  text: "Texto",
                  number: "Número",
                  money: "Valor",
                  date: "Data",
                  check: "Sim ou não",
                }).map(([v, n]) => (
                  <option value={v} key={v}>
                    {n}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="icon"
                aria-label="Excluir campo"
                onClick={() => set(fields.filter((_, k) => k !== i))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="outline"
            disabled={fields.length >= 14}
            onClick={() =>
              set([...fields, { key: "f-" + uid(), label: "", type: "text" }])
            }
          >
            <Plus />
            Adicionar campo
          </button>
          <footer className="actions">
            <button type="button" onClick={close}>
              Cancelar
            </button>
            <button className="primary">Adicionar módulo</button>
          </footer>
        </form>
      </div>
    </dialog>
  );
}
export function AdminDialog({ m }: { m: DialogState }) {
  const { s, save, busy, show } = useUI();
  const copy = s.companies.find((o) => o.id === m.key)?.config;
  const member = s.members.find((a) => a.id === m.key);
  const [sector, setSector] = useState(copy?.sector || "Supermercado"),
    [template, setTemplate] = useState(copy ? "Cópia" : "Supermercado");
  const [allowed, setAllowed] = useState(
    member?.allowed.filter((k) => s.org.config.enabled.includes(k)) || [],
  );
  const [link, setLink] = useState(""),
    [copied, setCopied] = useState(false);
  const founders = s.support?.founders ?? [];
  const [founderSlot, chooseFounder] = useState<number | undefined>(
    founders.length === 1 ? founders[0].slot : undefined,
  );
  if (
    (m.type === "support-grant" || m.type === "support-revoke") &&
    s.org.manager
  ) {
    const grant = m.type === "support-grant";
    return (
      <Dialog
        title={
          grant
            ? "Autorizar o fundador por 24 horas?"
            : "Encerrar o suporte agora?"
        }
      >
        <p>
          Empresa selecionada · <strong>{s.org.config.name}</strong>
        </p>
        {grant ? (
          <>
            <label>
              Quem poderá acessar a empresa?
              <select
                value={founderSlot ?? ""}
                disabled={busy}
                onChange={(event) =>
                  chooseFounder(Number(event.target.value) || undefined)
                }
              >
                <option value="">Selecione um fundador</option>
                {founders.map((f) => (
                  <option key={f.slot} value={f.slot}>
                    {f.name} · Fundador {f.slot}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Somente o fundador escolhido poderá visualizar os módulos ativos e
              fazer as alterações permitidas em Configurações → Limites do
              suporte. Só você gerencia os acessos da loja. Os dados visíveis
              podem ser copiados.
            </p>
            <p>
              Esta autorização substitui os convites e o acesso anterior do
              fundador nesta empresa. Você pode revogá-la antes das 24 horas.
            </p>
          </>
        ) : (
          <p>
            O fundador perderá o acesso a esta empresa. As alterações já salvas
            permanecerão.
          </p>
        )}
        <footer className="actions">
          <button
            className="outline"
            disabled={busy}
            onClick={() => show(null)}
          >
            Cancelar
          </button>
          <button
            className="primary"
            disabled={
              busy || (grant && !founders.some((f) => f.slot === founderSlot))
            }
            onClick={() =>
              save(
                m.type,
                { confirm: true, founderSlot: grant ? founderSlot : undefined },
                grant
                  ? "Suporte autorizado por 24 horas."
                  : "Suporte encerrado.",
              ).catch(() => {})
            }
          >
            {grant ? "Autorizar por 24 horas" : "Confirmar encerramento"}
          </button>
        </footer>
      </Dialog>
    );
  }
  if (m.type === "create")
    return (
      <Dialog title={copy ? "Duplicar modelo" : "Novo modelo"}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const config = copy ? { ...copy } : { ...standard(template) };
            config.name = String(f.get("name"));
            config.sector = sector;
            config.brand = String(f.get("brand"));
            config.logo = "";
            delete config.pixAccount;
            delete config.receiptInfo;
            save("create", { config }, "Modelo criado sem registros.").catch(
              () => {},
            );
          }}
        >
          <Field
            label="Nome da empresa"
            name="name"
            required
            placeholder="Ex. Loja de teste"
          />
          {!copy && (
            <label>
              Modelo inicial
              <select
                value={template}
                onChange={(e) => {
                  setTemplate(e.target.value);
                  setSector(
                    e.target.value === "Personalizado" ? "" : e.target.value,
                  );
                }}
              >
                {Object.keys(presets).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Categoria de negócio
            <input
              value={sector}
              required
              onChange={(e) => setSector(e.target.value)}
            />
          </label>
          <Field
            label="Marca do sistema"
            name="brand"
            initial={copy?.brand || "Lizzo"}
            required
          />
          <p>
            {copy
              ? "A cópia inclui os módulos, nomes e cores. Cadastros, histórico, acessos e logotipo começam em branco."
              : "Depois de criar, você pode ativar ou retirar qualquer módulo em Configurações."}
          </p>
          <Footer action="Criar modelo" />
        </form>
      </Dialog>
    );
  if (m.type === "revoke")
    return (
      <Dialog title="Remover acesso">
        <p>
          Remover o acesso de {member?.label} a {s.org.config.name}?
        </p>
        <button
          disabled={busy}
          className="primary"
          onClick={() =>
            save("revoke", { member: m.key }, "Acesso removido.").catch(
              () => {},
            )
          }
        >
          Remover acesso
        </button>
      </Dialog>
    );
  return (
    <Dialog
      title={member ? "Permissões de " + member.label : "Convidar pessoa"}
    >
      {link ? (
        <>
          <p>
            Compartilhe o link privado com a pessoa escolhida. O convite vale
            por 24 horas, é exclusivo do e-mail informado e exige acesso à
            instalação.
          </p>
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            <ClipboardCopy />
            {copied ? "Copiado" : "Copiar convite"}
          </button>
        </>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const name = form.get("name");
            try {
              const res = await save(
                m.type,
                { member: m.key, name, email: form.get("email"), allowed },
                member ? "Permissões atualizadas." : "",
                !!member,
              );
              if (res.invite)
                setLink(location.origin + "/entrar#convite=" + res.invite);
            } catch {}
          }}
        >
          {!member && (
            <>
              <Field name="name" label="Nome da pessoa" required />
              <Field
                name="email"
                label="E-mail de acesso"
                type="email"
                required
              />
            </>
          )}
          <p>Módulos que esta pessoa pode consultar e operar</p>
          <ModuleList
            value={allowed}
            config={s.org.config}
            onChange={setAllowed}
          />
          <Footer
            action={member ? "Salvar permissões" : "Gerar convite"}
            disabled={!member && !allowed.length}
          />
        </form>
      )}
    </Dialog>
  );
}
