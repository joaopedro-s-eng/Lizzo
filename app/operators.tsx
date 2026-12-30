"use client";
import {
  passwordMinLength,
  passwordMaxLength,
  passwordHint,
  validNewPassword,
} from "@/lib/password-policy.mjs";
import { useState, type FormEvent } from "react";
import {
  KeyRound,
  LogOut,
  Plus,
  UserRound,
  Vault,
  History,
  Check,
} from "lucide-react";
import {
  type Session,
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
          <b>titular</b>.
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
            maxLength={passwordMaxLength}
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
  seat: "Perfil",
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
  "import-catalog": "Importação de cadastros",
  variants: "Grade",
  invite: "Convite",
  revoke: "Revogação",
  permissions: "Permissões",
};
export function Team() {
  const { s, show, go } = useUI();
  const [log, history] = useState(false);
  const [filter, choose] = useState("");
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Equipe</h1>
          <p>
            Defina quem pode entrar, quais ações cada pessoa pode realizar e
            confira o histórico.
          </p>
        </div>
        <div className="flex wrap">
          <button className="outline" onClick={() => history(!log)}>
            <History />
            {log ? "Ver perfis" : "Histórico de ações"}
          </button>
          <button className="primary" onClick={() => show({ type: "seat" })}>
            <Plus />
            Criar acesso
          </button>
        </div>
      </div>
      <div className="tab-buttons">
        {s.org.config.enabled.includes("staff") && (
          <button onClick={() => go("staff")}>Pessoas</button>
        )}
        <button
          className="selected"
          aria-current="page"
          onClick={() => history(false)}
        >
          Perfis de acesso
        </button>
      </div>
      {log ? (
        <section className="card staff-panel stack">
          <label>
            Filtrar por operador
            <select value={filter} onChange={(e) => choose(e.target.value)}>
              <option value="">Todos</option>
              {s.seats?.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name} · {p.code}
                </option>
              ))}
            </select>
          </label>
          <small>Últimas 150 ações da empresa</small>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {["Data e hora", "Operador", "Ação", "Detalhe", "Caixa"].map(
                    (k) => (
                      <th key={k}>{k}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {s.log
                  ?.filter((e) => !filter || filter === e.operatorId)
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
      ) : !s.seats ? (
        <section className="card stack staff-panel">
          <h2>Quem vai usar o sistema?</h2>
          <p>
            Use <b>Criar acesso</b> para adicionar uma pessoa. No primeiro
            cadastro você também define a senha do titular, que administra as
            permissões.
          </p>
          <div className="staff-starters">
            {Object.entries(accessPresets).map(([key, p]) => (
              <button
                className="outline"
                key={key}
                onClick={() => show({ type: "seat", kind: key })}
              >
                <UserRound />
                <strong>{p.name}</strong>
                <small>{p.note}</small>
              </button>
            ))}
          </div>
          <h3>Usar apenas o titular</h3>
          <p>
            Defina uma senha exclusiva de gestão para o perfil titular. A partir
            do próximo login, todos precisarão escolher um perfil após entrar na
            empresa.
          </p>
          <button className="outline" onClick={() => show({ type: "protect" })}>
            <KeyRound />
            Configurar perfil titular
          </button>
        </section>
      ) : (
        <section className="card staff-panel stack">
          <p>
            Escolha alguém de <b>Pessoas</b> ou crie um perfil independente.
            Para trabalhar no caixa, vincule o perfil em{" "}
            <button className="text-link" onClick={() => go("till")}>
              Caixa
            </button>
            . Ao passar o terminal a outro operador, use <b>Trocar perfil</b>.
          </p>
          {!s.seats.length && <p>Crie o primeiro perfil para a equipe.</p>}
          {s.seats.map((p) => (
            <div key={p.id} className="staff-person">
              <UserRound />
              <div>
                <strong>
                  {p.name} · {p.code}
                </strong>
                <small>
                  {p.role} · {p.active ? "Ativo" : "Inativo"} ·{" "}
                  {s.entries.find((e) => e.id === p.employee)?.name ||
                    (p.employee
                      ? "Vinculado à equipe"
                      : "Sem vínculo com cadastro")}{" "}
                  {s.registers
                    ?.filter((r) => r.assigned === p.id)
                    .map((r) => " · " + r.name)}
                </small>
              </div>
              <button
                className="outline"
                onClick={() => show({ type: "seat", key: p.id })}
              >
                Editar permissões
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
const accessPresets: Record<
  string,
  { name: string; note: string; modules: string[]; rights: string[] }
> = {
  cash: {
    name: "Operador de caixa",
    note: "Vende, recebe, abre e fecha o caixa.",
    modules: ["sales", "stock", "finance", "clients"],
    rights: ["sell", "till", "open", "close", "settle"],
  },
  stock: {
    name: "Estoquista",
    note: "Cadastra produtos, grades e movimentações.",
    modules: ["stock", "suppliers"],
    rights: ["receive", "stockEdit", "move", "variants"],
  },
  viewer: {
    name: "Consulta",
    note: "Acompanha vendas, estoque e relatórios.",
    modules: ["sales", "stock", "reports"],
    rights: [],
  },
  custom: {
    name: "Personalizado",
    note: "Você escolhe os módulos e ações.",
    modules: [],
    rights: [],
  },
};
export function StaffDialog({
  type,
  id,
  employee,
  preset = "custom",
}: {
  type: string;
  id?: string;
  employee?: string;
  preset?: string;
}) {
  const { s, save } = useUI();
  const first = type === "seat" && !s.seats;
  const choice = accessPresets[preset] || accessPresets.custom;
  const person = s.seats?.find((p) => p.id === id);
  const [linked, link] = useState(person?.employee || employee || "");
  const staff = s.entries.filter(
    (e) =>
      e.kind === "staff" &&
      e.status !== "Arquivado" &&
      !s.seats?.some((p) => p.employee === e.id && p.id !== id),
  );
  const selected = staff.find((e) => e.id === linked);
  const register = s.registers?.find((r) => r.id === id);
  const [error, fail] = useState("");
  const [rights, setRights] = useState(person?.rights || choice.rights);
  const [modules, setModules] = useState(person?.modules || choice.modules);
  const allowed = s.org.config.enabled;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const password = data.get("password");
    if (
      (password && !validNewPassword(String(password))) ||
      (first && !validNewPassword(String(data.get("managerPassword"))))
    ) {
      fail(passwordHint);
      return;
    }
    if (type === "protect" && password !== data.get("confirm")) {
      fail("As senhas não coincidem.");
      return;
    }
    const body =
      type === "seat"
        ? {
            seat: {
              id,
              name: data.get("name"),
              employee: linked || undefined,
              role: data.get("role"),
              code: data.get("code"),
              active: data.has("active"),
              modules: modules.filter((k) => allowed.includes(k)),
              rights,
              password,
            },
          }
        : type === "register"
          ? {
              register: {
                id,
                name: data.get("name"),
                assigned: data.get("assigned"),
              },
            }
          : { password, current: data.get("current") };
    if (first && data.get("managerPassword") !== data.get("confirm")) {
      fail("A confirmação da senha do titular está diferente.");
      return;
    }
    if (
      type === "seat" &&
      data.has("active") &&
      !modules.some((m) => allowed.includes(m))
    ) {
      fail("Escolha ao menos um módulo para o perfil ativo.");
      return;
    }
    save(
      first ? "protect" : type,
      first
        ? {
            ...body,
            current: data.get("current"),
            password: data.get("managerPassword"),
          }
        : body,
      first ? "Segundo login ativado e acesso criado." : "Alterações salvas.",
    ).catch(() => {});
  }
  const pass = (
    <label>
      {person
        ? "Nova senha (deixe em branco para manter)"
        : `Senha do perfil · mínimo de ${passwordMinLength} caracteres`}
      <input
        name="password"
        type="password"
        autoComplete="new-password"
        required={!person}
        minLength={passwordMinLength}
        maxLength={passwordMaxLength}
      />
    </label>
  );
  return (
    <Dialog
      wide={type === "seat"}
      title={
        type === "protect"
          ? "Ativar segundo login"
          : type === "seat"
            ? person
              ? "Editar perfil"
              : "Criar acesso"
            : register
              ? "Editar caixa"
              : "Novo caixa"
      }
    >
      <form className="pos-stack" onSubmit={submit}>
        {type === "protect" ? (
          <>
            <p>
              Guarde a senha de gestão em local seguro. Ela é diferente da senha
              compartilhada de entrada. O código do administrador da empresa é{" "}
              <b>titular</b>.
            </p>
            <label>
              Senha atual da conta da empresa
              <input
                required
                name="current"
                type="password"
                autoComplete="current-password"
              />
            </label>
            {pass}
            <label>
              Confirme a senha do titular
              <input
                required
                name="confirm"
                type="password"
                autoComplete="new-password"
              />
            </label>
          </>
        ) : type === "register" ? (
          <>
            <label>
              Nome do caixa
              <input
                name="name"
                required
                maxLength={64}
                defaultValue={register?.name}
                placeholder="Caixa 02"
              />
            </label>
            <label>
              Responsável
              <select name="assigned" defaultValue={register?.assigned || ""}>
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
                      {p.name} · {p.code}
                    </option>
                  ))}
              </select>
            </label>
            <small>
              Para atribuir um caixa, o perfil precisa de Financeiro e Consultar
              caixa. Feche o turno antes de trocar o responsável.
            </small>
          </>
        ) : (
          <>
            {first && (
              <>
                <h3>1 · Proteja a gestão da empresa</h3>
                <p>
                  Faça isso uma única vez. Entre como <b>titular</b> para
                  gerenciar a equipe. Guarde a senha de gestão separadamente.
                </p>
                <label>
                  Senha atual da empresa
                  <input
                    type="password"
                    autoComplete="current-password"
                    name="current"
                    required
                    maxLength={passwordMaxLength}
                  />
                </label>
                <div className="pos-pair">
                  <label>
                    Nova senha do titular
                    <input
                      type="password"
                      autoComplete="new-password"
                      name="managerPassword"
                      required
                      minLength={passwordMinLength}
                      maxLength={passwordMaxLength}
                    />
                  </label>
                  <label>
                    Confirme a senha do titular
                    <input
                      type="password"
                      autoComplete="new-password"
                      name="confirm"
                      required
                      minLength={passwordMinLength}
                      maxLength={passwordMaxLength}
                    />
                  </label>
                </div>
                <h3>2 · Crie o acesso da pessoa</h3>
              </>
            )}
            {allowed.includes("staff") && (
              <label>
                Pessoa da equipe
                <select value={linked} onChange={(e) => link(e.target.value)}>
                  <option value="">Perfil independente</option>
                  {staff.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
                <small>
                  O vínculo identifica a pessoa. Na venda, o vendedor escolhido
                  recebe a comissão.
                </small>
              </label>
            )}
            <div className="pos-pair">
              <label>
                Nome de acesso
                <input
                  name="name"
                  required
                  key={"name" + linked}
                  defaultValue={
                    linked === person?.employee
                      ? person?.name
                      : selected?.name || person?.name
                  }
                  maxLength={64}
                />
              </label>
              <label>
                Código de usuário
                <input
                  name="code"
                  pattern="[A-Za-z0-9._\-]+"
                  title="Letras, números, ponto, hífen ou sublinhado"
                  required
                  defaultValue={person?.code}
                  maxLength={32}
                />
              </label>
            </div>
            <label>
              Cargo
              <input
                name="role"
                required
                key={"role" + linked}
                defaultValue={
                  linked === person?.employee
                    ? person?.role
                    : selected?.category ||
                      person?.role ||
                      (preset !== "custom" ? choice.name : "")
                }
                placeholder="Operador de caixa"
                maxLength={64}
              />
            </label>
            {pass}
            <label className="staff-check">
              <input
                type="checkbox"
                name="active"
                defaultChecked={person?.active ?? true}
              />
              Perfil ativo
            </label>
            <label>
              Permissões sugeridas
              <select
                defaultValue=""
                onChange={(e) => {
                  const preset = accessPresets[e.target.value];
                  if (preset) {
                    setModules(
                      preset.modules.filter((m) => allowed.includes(m)),
                    );
                    setRights(preset.rights);
                    e.target.value = "";
                  }
                }}
              >
                <option value="">
                  Escolha para preencher as opções abaixo
                </option>
                <option value="cash">
                  Operador de caixa · vendas, abertura, recebimento e fechamento
                </option>
                <option value="stock">
                  Estoquista · cadastro, grade e movimentações
                </option>
                <option value="viewer">
                  Consulta · vendas, estoque e relatórios
                </option>
              </select>
              <small>
                Revise as opções antes de salvar. Sangrias, suprimentos e
                estornos exigem autorização separada.
              </small>
            </label>
            <h3>Módulos visíveis</h3>
            <div className="staff-options">
              {allowed.map((k) => (
                <label key={k} className="staff-check">
                  <input
                    type="checkbox"
                    checked={modules.includes(k)}
                    onChange={(e) =>
                      setModules(
                        e.target.checked
                          ? [...modules, k]
                          : modules.filter((v) => v !== k),
                      )
                    }
                  />
                  {label(s.org.config, k)}
                </label>
              ))}
            </div>
            <h3>Operações permitidas</h3>
            <small>
              Cada ação exige acesso ao módulo correspondente. Para operar um
              caixa, também atribua o perfil na tela Caixa.
            </small>
            <div className="staff-options">
              {Object.entries(duties).map(([k, n]) => (
                <label key={k} className="staff-check">
                  <input
                    type="checkbox"
                    checked={rights.includes(k)}
                    onChange={(e) =>
                      setRights(
                        e.target.checked
                          ? [...rights, k]
                          : rights.filter((v) => v !== k),
                      )
                    }
                  />
                  {n}
                </label>
              ))}
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <Footer
          action={
            first
              ? "Ativar e criar acesso"
              : type === "protect"
                ? "Ativar segundo login"
                : "Salvar"
          }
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
  const { s } = useUI();
  const target = operator ? "seat" : "owner";
  const [error, fail] = useState(""),
    [busy, work] = useState(false);
  return (
    <section className="card staff-panel stack">
      {!operator && (
        <>
          <h2>Senha da conta</h2>
          <p>
            Solicite um link de uso único no e-mail da conta para redefinir a
            senha.
          </p>
          <a href="/recuperar-senha">Solicitar redefinição por e-mail</a>
        </>
      )}
      {(operator || s.seats) && (
        <>
          <h2>{operator ? "Senha do perfil" : "Senha de gestão"}</h2>
          <form
            className="stack"
            style={{ maxWidth: 470 }}
            key={target}
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              if (!validNewPassword(String(fields.password))) {
                fail(passwordHint);
                return;
              }
              work(true);
              fail("");
              try {
                await parse(
                  await fetch("/api/senha", {
                    method: "POST",
                    headers: {
                      "x-nexo": "1",
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      ...fields,
                      target,
                      operatorId: s.operator?.id,
                    }),
                  }),
                );
                localStorage.setItem(
                  "nexo-account-changed",
                  String(Date.now()),
                );
                location.assign("/entrar");
              } catch (err) {
                fail((err as Error).message);
                work(false);
              }
            }}
          >
            <p>
              {operator
                ? "Altere apenas a senha do seu perfil."
                : "Esta é a senha de gestão usada com o código titular."}{" "}
              Entre novamente após salvar.
            </p>
            <label>
              Senha atual
              <input
                type="password"
                name="current"
                autoComplete="current-password"
                required
                maxLength={passwordMaxLength}
              />
            </label>
            <label>
              Nova senha · mínimo de {passwordMinLength} caracteres
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={passwordMinLength}
                required
                maxLength={passwordMaxLength}
              />
            </label>
            <label>
              Confirme a nova senha
              <input
                type="password"
                name="confirm"
                autoComplete="new-password"
                minLength={passwordMinLength}
                required
                maxLength={passwordMaxLength}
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
          </form>
        </>
      )}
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
