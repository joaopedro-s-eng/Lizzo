"use client";
import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  CircleDashed,
  Download,
  History,
  FileCheck2,
  CircleX,
  Pencil,
} from "lucide-react";
import { scenarios, type CheckResult } from "@/lib/homologacao";
import { label } from "@/lib/business";
import { Dialog, Footer, useUI } from "./ui";

const results = {
  pendente: ["Pendente", CircleDashed],
  aprovado: ["Aprovado", CheckCircle2],
  falhou: ["Falhou", CircleX],
} as const;
const actions: Record<string, string> = {
  review: "Resultado de teste",
  configure: "Personalização",
  invite: "Convite criado",
  permissions: "Permissões alteradas",
  revoke: "Acesso revogado",
  sell: "Venda registrada",
  settle: "Venda recebida",
  void: "Venda estornada",
  save: "Registro salvo",
  archive: "Arquivo atualizado",
  status: "Situação alterada",
  move: "Estoque movimentado",
};
const shortDate = (value: number) =>
  new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

export function ReviewDialog({ id }: { id: string }) {
  const { s, save } = useUI();
  const scenario = scenarios.find((c) => c.id === id)!;
  const existing = s.evidence?.reviews.find((r) => r.checkId === id);
  const [result, setResult] = useState<CheckResult>(
    existing?.result ?? "pendente",
  );
  const [note, setNote] = useState(existing?.note ?? "");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save(
      "review",
      { check: { checkId: id, result, note } },
      "Resultado registrado.",
    ).catch(() => {});
  }
  return (
    <Dialog title={scenario.title}>
      <form onSubmit={submit} className="stack">
        <p>{scenario.instruction}</p>
        <label>
          Resultado
          <select
            value={result}
            onChange={(e) => setResult(e.target.value as CheckResult)}
          >
            {Object.entries(results).map(([key, [name]]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Observação{result === "falhou" ? " obrigatória" : ""}
          <textarea
            placeholder="O que aconteceu? Use apenas informações fictícias."
            rows={4}
            maxLength={320}
            value={note}
            required={result === "falhou"}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <Footer
          action="Salvar resultado"
          disabled={result === "falhou" && !note.trim()}
        />
      </form>
    </Dialog>
  );
}

export function ReviewPanel() {
  const { s, show } = useUI();
  if (!s.evidence) return null;
  const { reviews, events } = s.evidence;
  const rows = scenarios.map((test) => ({
    ...test,
    result: "pendente" as CheckResult,
    note: "",
    ...reviews.find((r) => r.checkId === test.id),
  }));
  const passed = rows.filter((r) => r.result === "aprovado").length;
  const failed = rows.filter((r) => r.result === "falhou").length;
  function download() {
    const evidence = {
      ambiente: "homologação",
      empresa: s.org.config.name,
      revisao: s.revision,
      geradoEm: new Date().toISOString(),
      testesManuais: rows,
      ultimasOperacoes: events,
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(evidence, null, 2)], {
        type: "application/json",
      }),
    );
    a.download =
      "homologacao-" + s.org.id.slice(0, 8) + "-r" + s.revision + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <div className="page-title">
        <div>
          <h1>Homologação</h1>
          <p>{s.org.config.name} · Validação manual por empresa</p>
        </div>
        <button className="outline" onClick={download}>
          <Download />
          Exportar resultados
        </button>
      </div>
      <div className="trial-grid">
        <section className="card trial-tests">
          <div className="trial-intro">
            <div className="flex between">
              <h2>Roteiro de testes</h2>
              <strong>
                {passed} de {rows.length} aprovados
              </strong>
            </div>
            <div className="trial-progress" aria-hidden="true">
              {rows.map((r) => (
                <i key={r.id} className={r.result} />
              ))}
            </div>
            <p>
              {rows.length - passed - failed} pendentes · {failed} com falha
            </p>
          </div>
          {rows.map((r, i) => {
            const [name, Icon] = results[r.result];
            return (
              <button
                key={r.id}
                className="trial-row"
                onClick={() => show({ type: "review", key: r.id })}
              >
                <span className="trial-count">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>
                  <b>{r.title}</b>
                  <small>
                    {r.note || "Ver instruções e registrar resultado"}
                  </small>
                </span>
                <span className={"trial-result " + r.result}>
                  <Icon />
                  {name}
                </span>
                <Pencil />
              </button>
            );
          })}
        </section>
        <div className="stack">
          <section className="card trial-info">
            <h2 className="flex">
              <FileCheck2 />
              Critério de aprovação
            </h2>
            <p>
              Execute cada teste antes de marcar o resultado. Se houver falha,
              anote como reproduzi-la. O roteiro não libera a empresa para
              produção.
            </p>
            <p>
              Use a conta titular. Testes com outra identidade exigem um
              ambiente autorizado para a equipe.
            </p>
          </section>
          <section className="card trial-info">
            <h2 className="flex">
              <History />
              Atividade recente
            </h2>
            <p>Até 15 operações da empresa. Horário de Brasília.</p>
            {events.length === 0 && <p>Nenhuma alteração registrada.</p>}
            {events.map((ev) => (
              <div className="trial-event" key={ev.revision}>
                <b>
                  {actions[ev.action] ?? "Alteração"}
                  {ev.module ? " · " + label(s.org.config, ev.module) : ""}
                </b>
                <small>
                  {shortDate(ev.created)} · {ev.role} · Revisão {ev.revision}
                </small>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
