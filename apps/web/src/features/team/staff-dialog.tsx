"use client";

import {
  passwordMinLength,
  passwordMaxLength,
  passwordHint,
  validNewPassword,
} from "@lizzo/contracts/auth/password-policy";
import { useState, type FormEvent } from "react";
import { duties } from "@lizzo/contracts/team/operators";
import { label } from "@lizzo/domain/companies/modules";
import { useUI } from "../../shared/context/workspace";
import { Footer, Dialog } from "../../shared/ui/dialog";

export const accessPresets: Record<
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
