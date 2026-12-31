"use client";

import { useState } from "react";
import { KeyRound, Plus, UserRound, History } from "lucide-react";
import { timestamp } from "@lizzo/domain/format/dates";
import { useUI } from "../../shared/context/workspace";
import { accessPresets } from "./staff-dialog";
import "./operators.css";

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
