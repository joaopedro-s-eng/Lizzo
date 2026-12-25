"use client";
import { useState, type FormEvent } from "react";
import { KeyRound, LogOut, Plus, UserRound, Vault, Check } from "lucide-react";
import {
  type Session,
  type AccessRole,
  nextSeatCode,
  type Config,
  type Appearance,
  appearanceFor,
  duties,
  label,
  timestamp,
  currentTill,
  formatMoney,
  layouts,
  mainRegister,
} from "@/lib/business";
import { useUI, parse, Footer, Dialog, Mark } from "./ui";
import "./operators.css";

export async function seatAction(body: Record<string, unknown>) {
  await parse(
    await fetch("/api/operador", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-nexo": "1" },
      body: JSON.stringify(body),
    }),
  );
  localStorage.setItem("nexo-account-changed", String(Date.now()));
  location.reload();
}
export function Gate({ logout }: { logout: () => void }) {
  const [busy, setBusy] = useState(false),
    [error, fail] = useState("");
  return (
    <div className="gate">
      <form
        className="card staff-panel stack seat-login"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await seatAction({
              action: "login",
              ...Object.fromEntries(new FormData(e.currentTarget)),
            });
          } catch (err) {
            fail((err as Error).message);
            setBusy(false);
          }
        }}
      >
        <div className="wordmark">
          <Mark />
          Lizzo
        </div>
        <h1>Identifique-se</h1>
        <p>
          Use seu perfil de acesso. Para gerenciar a empresa, entre com o código{" "}
          <b>1</b>.
        </p>
        <label>
          Nome ou código de usuário
          <input name="login" autoComplete="username" required maxLength={64} />
        </label>
        <label>
          Senha do perfil
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          <KeyRound />
          Entrar no perfil
        </button>
        <button type="button" className="text-link" onClick={logout}>
          <LogOut />
          Sair da empresa
        </button>
      </form>
    </div>
  );
}
const verbs: Record<string, string> = {
  layout: "Modelo de layout",
  "support-grant": "Autorização do suporte",
  "support-revoke": "Revogação do suporte",
  role: "Perfil de acesso",
  seat: "Pessoa da equipe",
  register: "Caixa",
  protect: "Ativação",
  receive: "Entrada",
  till: "Turno",
  move: "Movimentação",
  save: "Cadastro",
  sell: "Venda",
  void: "Estorno",
  settle: "Recebimento",
  archive: "Arquivo",
  status: "Situação",
  configure: "Configuração",
  variants: "Grade",
  invite: "Convite",
  revoke: "Revogação",
  permissions: "Permissões",
};
const baseRoles = (enabled: string[]): AccessRole[] =>
  [
    {
      id: "operational",
      name: "Operacional",
      modules: [
        "sales",
        "finance",
        "stock",
        "clients",
        "staff",
        "reports",
        "delivery",
        "kitchen",
        "calendar",
      ],
      rights: ["sell", "settle", "till", "open", "close", "records"],
    },
    {
      id: "cash",
      name: "Operador de caixa",
      modules: ["sales", "finance", "stock", "clients", "staff"],
      rights: ["sell", "settle", "till", "open", "close"],
    },
    {
      id: "stock",
      name: "Estoquista",
      modules: ["stock", "suppliers"],
      rights: ["stockEdit", "move", "receive", "variants"],
    },
    { id: "viewer", name: "Consulta", modules: enabled, rights: [] },
    {
      id: "admin",
      name: "Administrador",
      modules: enabled,
      rights: Object.keys(duties),
    },
  ].map((p) => ({
    ...p,
    modules: p.modules.filter((m) => enabled.includes(m)),
  }));
export function Team() {
  const { s, show, go } = useUI(),
    [tab, pick] = useState("Equipe"),
    [filter, choose] = useState("");
  const roles = [...baseRoles(s.org.config.enabled), ...(s.roles || [])];
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Equipe e acessos</h1>
          <p>
            Uma pessoa usa código e senha. Um perfil reúne permissões que podem
            ser reutilizadas.
          </p>
        </div>
        {tab === "Perfis de acesso" ? (
          <button className="primary" onClick={() => show({ type: "role" })}>
            <Plus />
            Criar perfil
          </button>
        ) : (
          <button className="primary" onClick={() => show({ type: "seat" })}>
            <Plus />
            Adicionar pessoa
          </button>
        )}
      </div>
      <div className="tab-buttons">
        {s.org.config.enabled.includes("staff") && (
          <button onClick={() => go("staff")}>Cadastros</button>
        )}
        {["Equipe", "Perfis de acesso", "Histórico"].map((t) => (
          <button
            className={t === tab ? "selected" : ""}
            key={t}
            onClick={() => pick(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Histórico" ? (
        <section className="card stack staff-panel">
          <label>
            Últimas 150 ações
            <select value={filter} onChange={(e) => choose(e.target.value)}>
              <option value="">Toda a equipe</option>
              {s.seats?.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name} · {p.code}
                </option>
              ))}
            </select>
          </label>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Quem</th>
                  <th>Ação</th>
                  <th>Detalhe</th>
                  <th>Caixa</th>
                </tr>
              </thead>
              <tbody>
                {s.log
                  ?.filter((e) => !filter || e.operatorId === filter)
                  .map((e) => (
                    <tr key={e.id}>
                      <td>{timestamp(e.at)}</td>
                      <td>
                        {e.by} · {e.code}
                      </td>
                      <td>{verbs[e.action] || e.action}</td>
                      <td>{e.target}</td>
                      <td>{e.register || "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : tab === "Perfis de acesso" ? (
        <section className="card stack staff-panel">
          <h2>Modelos de permissão</h2>
          <p>
            Não têm senha. Ao aplicar um modelo, você pode ajustar as permissões
            para cada pessoa. Alterar um modelo não substitui permissões que já
            foram concedidas.
          </p>
          {roles.map((role) => (
            <div className="staff-person" key={role.id}>
              <div>
                <strong>{role.name}</strong>
                <small>
                  {role.modules
                    .map((m) => label(s.org.config, m))
                    .join(" · ") || "Módulos desativados"}
                </small>
                <small>
                  {role.rights
                    .map((k) => duties[k as keyof typeof duties])
                    .join(", ") || "Somente leitura"}
                </small>
              </div>
              <button
                className="outline"
                onClick={() => show({ type: "role", key: role.id })}
              >
                {s.roles?.some((r) => r.id === role.id) ? "Editar" : "Duplicar"}
              </button>
              <button
                className="outline"
                disabled={
                  role.id === "admin" && s.seats?.some((p) => p.code === "0")
                }
                onClick={() => show({ type: "seat", kind: role.id })}
              >
                Usar na equipe
              </button>
            </div>
          ))}
        </section>
      ) : (
        <section className="card stack staff-panel">
          <p>
            Escolha <b>Adicionar pessoa</b>, confira o perfil sugerido e defina
            a senha. Para o PDV, atribua o operador em Caixa. Use Trocar perfil
            ao passar o terminal.
          </p>
          <div className="staff-person">
            <KeyRound />
            <div>
              <strong>1 · {s.user}</strong>
              <small>Titular · {s.ownerEmail}</small>
            </div>
            {!s.seats && (
              <button
                className="outline"
                onClick={() => show({ type: "protect" })}
              >
                Ativar segundo login
              </button>
            )}
            <button
              className="outline"
              onClick={() => show({ type: "verify", key: "account" })}
            >
              Conferir conta
            </button>
            {s.seats && (
              <button
                className="outline"
                onClick={() => show({ type: "verify", key: "1" })}
              >
                Conferir titular
              </button>
            )}
          </div>
          {!s.seats?.some((p) => p.code === "0") && (
            <div className="staff-person">
              <UserRound />
              <div>
                <strong>0 · Administrador</strong>
                <small>
                  Reservado · cadastre o responsável e defina a senha com o
                  administrador.
                </small>
              </div>
              <button
                className="outline"
                onClick={() => show({ type: "seat", kind: "admin" })}
              >
                Cadastrar administrador
              </button>
            </div>
          )}
          {s.seats?.map((p) => (
            <div className="staff-person" key={p.id}>
              <UserRound />
              <div>
                <strong>
                  {p.code} · {p.name}
                </strong>
                <small>
                  {p.role} · {p.active ? "Ativo" : "Inativo"} ·{" "}
                  {p.email || "Sem e-mail"}
                </small>
                <small>
                  {s.registers
                    ?.filter((r) => r.assigned === p.id)
                    .map((r) => r.name)
                    .join(", ")}
                </small>
              </div>
              {p.email && p.active && (
                <button
                  className="outline"
                  onClick={() => show({ type: "verify", key: p.code })}
                >
                  Conferir dados
                </button>
              )}
              <button
                className="outline"
                onClick={() => show({ type: "seat", key: p.id })}
              >
                Editar acesso
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
export function Credentials({ code }: { code: string }) {
  const { s } = useUI(),
    [status, set] = useState(""),
    [busy, work] = useState(false);
  const email =
    code === "account" || code === "1"
      ? s.ownerEmail
      : s.operator?.email || s.seats?.find((p) => p.code === code)?.email;
  return (
    <Dialog title="Conferir e-mail e senha">
      <form
        className="pos-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          work(true);
          set("");
          const form = e.currentTarget;
          const fields = Object.fromEntries(new FormData(form));
          try {
            await parse(
              await fetch("/api/conferir", {
                method: "POST",
                headers: { "x-nexo": "1", "Content-Type": "application/json" },
                body: JSON.stringify({ ...fields, code }),
              }),
            );
            set("E-mail e senha conferem.");
          } catch (err) {
            set((err as Error).message);
          } finally {
            work(false);
            form.reset();
          }
        }}
      >
        <p>
          {code === "account" ? "Entrada da empresa" : "Código " + code} · A
          conferência não altera a senha ou a sessão.
        </p>
        <label>
          E-mail
          <input name="email" type="email" defaultValue={email} required />
        </label>
        <label>
          Senha atual
          <input name="password" type="password" required maxLength={128} />
        </label>
        {status && <p role="status">{status}</p>}
        <Footer disabled={busy} action="Conferir" />
      </form>
    </Dialog>
  );
}
export function StaffDialog({
  type,
  id,
  employee,
  preset,
}: {
  type: string;
  id?: string;
  employee?: string;
  preset?: string;
}) {
  const { s, save } = useUI(),
    c = s.org.config,
    person = s.seats?.find((p) => p.id === id),
    box = s.registers?.find((r) => r.id === id);
  const roles = [...baseRoles(c.enabled), ...(s.roles || [])],
    editing = s.roles?.find((r) => r.id === id),
    template = type === "role",
    member = type === "seat",
    protect = type === "protect" || (member && !s.seats);
  const initial =
    person || roles.find((r) => r.id === (id || preset)) || roles[0];
  const [roleId, pick] = useState(
      person?.roleId || (person ? "custom" : initial.id),
    ),
    [permissions, allow] = useState(initial.rights),
    [mods, enable] = useState(
      initial.modules.filter((m) => c.enabled.includes(m)),
    ),
    [limit, cap] = useState(
      initial.limit === undefined ? "" : String(initial.limit / 100),
    ),
    [error, fail] = useState(""),
    [linked, link] = useState(person?.employee || employee || "");
  const people = s.entries.filter(
      (e) =>
        e.kind === "staff" &&
        e.status !== "Arquivado" &&
        !s.seats?.some((p) => p.employee === e.id && p.id !== person?.id),
    ),
    selected = people.find((e) => e.id === linked);
  const role = roles.find((r) => r.id === roleId);
  const code =
    person?.code ?? (roleId === "admin" ? "0" : nextSeatCode(s.seats || []));
  function apply(k: string) {
    pick(k);
    const next = roles.find((r) => r.id === k);
    allow(next?.rights || []);
    enable(next?.modules.filter((m) => c.enabled.includes(m)) || []);
    cap(next?.limit === undefined ? "" : String(next.limit / 100));
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    if (protect && d.password !== d.confirm) {
      fail("As senhas de gestão precisam ser iguais.");
      return;
    }
    if ((member || template) && !mods.length) {
      fail("Selecione pelo menos um módulo.");
      return;
    }
    const grants = {
      modules: mods,
      rights: permissions,
      limit: limit === "" ? undefined : Math.round(Number(limit) * 100),
    };
    const body: Record<string, unknown> = {};
    if (protect)
      Object.assign(body, { password: d.password, current: d.current });
    if (template) body.role = { ...grants, id: editing?.id, name: d.name };
    if (member)
      body.seat = {
        ...grants,
        id: person?.id,
        employee: linked || undefined,
        name: d.name,
        email: d.email,
        roleId,
        role: d.role,
        password: d.personal,
        active: !!d.active,
      };
    if (type === "register")
      body.register = { id, name: d.name, assigned: d.assigned };
    save(
      protect ? "protect" : type,
      body,
      member ? "Acesso salvo · código " + code : "Alterações salvas.",
    ).catch(() => {});
  }
  const checkList = (
    list: string[],
    selection: string[],
    change: (v: string[]) => void,
    names: (k: string) => string,
  ) => (
    <div className="staff-options">
      {list.map((k) => (
        <label className="staff-check" key={k}>
          <input
            type="checkbox"
            checked={selection.includes(k)}
            onChange={(e) =>
              change(
                e.target.checked
                  ? [...selection, k]
                  : selection.filter((m) => m !== k),
              )
            }
          />
          {names(k)}
        </label>
      ))}
    </div>
  );
  return (
    <Dialog
      wide={member || template}
      title={
        template
          ? "Perfil de acesso"
          : member
            ? person
              ? "Editar acesso"
              : "Adicionar pessoa"
            : type === "register"
              ? "Caixa e responsável"
              : "Ativar segundo login"
      }
    >
      <form className="pos-stack" onSubmit={submit}>
        {type === "register" && (
          <>
            <label>
              Nome do caixa
              <input
                required
                name="name"
                maxLength={64}
                defaultValue={box?.name}
              />
            </label>
            <label>
              Responsável
              <select name="assigned" defaultValue={box?.assigned || ""}>
                <option value="">Sem operador fixo</option>
                {s.seats
                  ?.filter(
                    (p) =>
                      p.active &&
                      p.modules.includes("finance") &&
                      p.rights.includes("till"),
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))}
              </select>
            </label>
            <small>
              Para aparecer aqui, a pessoa precisa de Financeiro e Consultar
              caixa.
            </small>
          </>
        )}
        {protect && (
          <>
            <h3>Primeira configuração · titular 1</h3>
            <p>
              Use uma senha diferente da entrada. Guarde a senha de gestão em
              lugar seguro.
            </p>
            <label>
              Senha da empresa
              <input
                type="password"
                name="current"
                required
                autoComplete="current-password"
              />
            </label>
            <div className="pos-pair">
              <label>
                Senha do titular
                <input
                  type="password"
                  name="password"
                  required
                  minLength={6}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </label>
              <label>
                Confirmar senha do titular
                <input
                  type="password"
                  name="confirm"
                  required
                  minLength={6}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </label>
            </div>
          </>
        )}
        {member && (
          <>
            <h3>Dados da equipe · código automático {code}</h3>
            {c.enabled.includes("staff") && (
              <label>
                Cadastro da equipe
                <select value={linked} onChange={(e) => link(e.target.value)}>
                  <option value="">Cadastrar nova pessoa</option>
                  {people.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="pos-pair">
              <label>
                Nome
                <input
                  key={linked}
                  required
                  maxLength={64}
                  name="name"
                  defaultValue={selected?.name || person?.name}
                />
              </label>
              <label>
                E-mail
                <input
                  key={linked + "email"}
                  type="email"
                  name="email"
                  defaultValue={selected?.email || person?.email}
                  maxLength={254}
                  placeholder="Para conferir credenciais"
                />
              </label>
            </div>
            <div className="pos-pair">
              <label>
                Perfil de acesso
                <select
                  value={roleId}
                  onChange={(e) => apply(e.target.value)}
                  disabled={person?.code === "0"}
                >
                  {roles
                    .filter(
                      (r) =>
                        r.id !== "admin" ||
                        person?.code === "0" ||
                        (!person && !s.seats?.some((p) => p.code === "0")),
                    )
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  <option value="custom">Personalizado</option>
                </select>
              </label>
              <label>
                Cargo
                <input
                  key={roleId + linked}
                  name="role"
                  required
                  maxLength={64}
                  defaultValue={
                    person?.role || selected?.category || role?.name
                  }
                />
              </label>
            </div>
            <label>
              {person
                ? "Nova senha · em branco mantém a atual"
                : "Senha individual · mínimo de 6 caracteres"}
              <input
                type="password"
                autoComplete="new-password"
                name="personal"
                required={!person}
                minLength={6}
                maxLength={128}
              />
            </label>
            <label className="staff-check">
              <input
                type="checkbox"
                name="active"
                defaultChecked={person?.active ?? true}
              />
              Acesso ativo
            </label>
          </>
        )}
        {template && (
          <label>
            Nome do perfil
            <input
              name="name"
              defaultValue={editing?.name}
              placeholder="Ex. Operacional de balcão"
              required
              maxLength={64}
            />
          </label>
        )}
        {(member || template) && (
          <>
            <h3>Módulos</h3>
            {checkList(c.enabled, mods, enable, (k) => label(c, k))}
            <h3>Permissões</h3>
            <small>
              São necessárias a permissão da ação e a do módulo correspondente.
              Revise antes de salvar.
            </small>
            {checkList(
              Object.keys(duties),
              permissions,
              allow,
              (k) => duties[k as keyof typeof duties],
            )}
            <label>
              Limite por saída em R$ · vazio para sem limite
              <input
                type="number"
                min="0"
                step=".01"
                value={limit}
                onChange={(e) => cap(e.target.value)}
              />
            </label>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <Footer
          action={member && protect ? "Ativar e criar acesso" : "Salvar"}
        />
      </form>
    </Dialog>
  );
}
export const registersOf = (s: Session) => s.registers ?? [mainRegister];
export function RegisterPick({
  value,
  onChange,
  info = false,
  label = "Caixa",
}: {
  value: string;
  onChange: (id: string) => void;
  info?: boolean;
  label?: string;
}) {
  const { s } = useUI();
  const boxes = registersOf(s);
  if (!boxes.length)
    return (
      <p className="error">
        Nenhum caixa atribuído ao seu perfil. Solicite acesso ao titular.
      </p>
    );
  const box = boxes.find((r) => r.id === value);
  const shift = currentTill(s.entries, value);
  return (
    <div className="register-pick">
      <label>
        <span>
          <Vault /> {label}
        </span>
        <select
          name="registerId"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {boxes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.cashier || "Sem operador fixo"}
            </option>
          ))}
        </select>
      </label>
      {info && box && (
        <small>
          {shift.open
            ? "Aberto · Saldo " + formatMoney(shift.balance)
            : "Fechado"}{" "}
          · {box.cashier || "Sem operador fixo"}
        </small>
      )}
    </div>
  );
}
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

export function Security({ operator = false }: { operator?: boolean }) {
  const { s, show } = useUI();
  const [target, setTarget] = useState(operator ? "seat" : "account");
  const [error, fail] = useState(""),
    [busy, work] = useState(false);
  return (
    <section className="card staff-panel stack">
      <h2>Trocar senha</h2>
      <button
        className="outline"
        onClick={() =>
          show({
            type: "verify",
            key: operator
              ? s.operator?.code
              : target === "owner"
                ? "1"
                : "account",
          })
        }
      >
        Conferir e-mail e senha
      </button>
      <form
        className="stack"
        style={{ maxWidth: 470 }}
        key={target}
        onSubmit={async (e) => {
          e.preventDefault();
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          work(true);
          fail("");
          try {
            await parse(
              await fetch("/api/senha", {
                method: "POST",
                headers: { "x-nexo": "1", "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...fields,
                  target,
                  operatorId: s.operator?.id,
                }),
              }),
            );
            localStorage.setItem("nexo-account-changed", String(Date.now()));
            location.assign("/entrar");
          } catch (err) {
            fail((err as Error).message);
            work(false);
          }
        }}
      >
        {!operator && s.seats && (
          <label>
            Qual senha deseja trocar?
            <select
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                fail("");
              }}
            >
              <option value="account">Entrada na empresa</option>
              <option value="owner">Perfil titular</option>
            </select>
          </label>
        )}
        <p>
          {operator
            ? "Altere apenas a senha do seu perfil."
            : target === "owner"
              ? "Esta é a senha de gestão usada com o código titular."
              : "Esta é a senha usada com o e-mail da conta. A troca encerra as sessões abertas."}{" "}
          Entre novamente após salvar.
        </p>
        <label>
          Senha atual
          <input
            type="password"
            name="current"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <label>
          Nova senha · mínimo de 6 caracteres
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={6}
            required
            maxLength={128}
          />
        </label>
        <label>
          Confirme a nova senha
          <input
            type="password"
            name="confirm"
            autoComplete="new-password"
            minLength={6}
            required
            maxLength={128}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy} className="primary">
          <KeyRound />
          Trocar senha e entrar novamente
        </button>
        {!operator && target === "account" && (
          <a href="/recuperar-senha">Esqueci minha senha</a>
        )}
      </form>
    </section>
  );
}

export function PersonalSettings() {
  const [tab, pick] = useState("layout");
  return (
    <>
      <h1>Configurações</h1>
      <div className="tab-buttons">
        <button
          className={tab === "layout" ? "selected" : ""}
          onClick={() => pick("layout")}
        >
          Personalização
        </button>
        <button
          className={tab === "password" ? "selected" : ""}
          onClick={() => pick("password")}
        >
          Segurança
        </button>
      </div>
      {tab === "layout" ? <Layouts /> : <Security operator />}
    </>
  );
}
