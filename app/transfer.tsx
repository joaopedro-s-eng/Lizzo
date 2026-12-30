"use client";

import { useRef, useState } from "react";
import { Download, ExternalLink, FileUp } from "lucide-react";
import { formatMoney, hasFeature, numeric, today } from "@/lib/business";
import {
  batchSize,
  countRecords,
  exportPacket,
  maxBytes,
  maxRecords,
  modulesFor,
  planTransfer,
  sections,
  type Section,
} from "@/lib/transfer";
import { Dialog, useUI } from "./ui";
import "./transfer.css";

const labels = {
  fornecedores: "Fornecedores",
  clientes: "Clientes",
  produtos: "Produtos",
};
type Preview = ReturnType<typeof planTransfer> & { revision: number };

function RecordSample({ preview }: { preview: Preview }) {
  return (
    <details>
      <summary>Ver amostra dos cadastros novos</summary>
      <div className="transfer-sample">
        {sections.map((k) => {
          const records = preview.batches.flatMap((batch) =>
            batch[k].map((e) => e),
          );
          return records.length ? (
            <div key={k}>
              <strong>{labels[k]}</strong>
              {records.slice(0, 10).map((e, i) => (
                <p key={i}>
                  {e.nome}
                  {"saldo" in e &&
                    ` · ${numeric(e.saldo)} ${e.unidade} · ${formatMoney(Math.round(e.preco * 100))}`}
                </p>
              ))}
              {records.length > 10 && (
                <small>Mais {records.length - 10} cadastros</small>
              )}
            </div>
          ) : null;
        })}
      </div>
    </details>
  );
}

function ImportPanel({
  reading,
  setReading,
}: {
  reading: boolean;
  setReading: (next: boolean) => void;
}) {
  const { s, busy, save, show, message } = useUI();
  const { config } = s.org;
  const [preview, setPreview] = useState<Preview>();
  const [confirmed, confirm] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [filename, setFilename] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const locked = busy || reading || !!progress;
  const total = preview
    ? Object.values(preview.added).reduce((n, v) => n + v, 0)
    : 0;

  async function inspect(file: File) {
    setFilename(file.name);
    setPreview(undefined);
    setError("");
    confirm(false);
    setReading(true);
    try {
      if (!/\.json$/i.test(file.name))
        throw Error(
          "Converta a base .fdb no computador antes de escolher o pacote .json.",
        );
      if (file.size > maxBytes) throw Error("O pacote deve ter até 10 MB.");
      const raw: unknown = JSON.parse(
        (await file.text()).replace(/^\uFEFF/, ""),
      );
      setPreview({
        ...planTransfer(raw, s.entries, config),
        revision: s.revision,
      });
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : "O arquivo não contém um pacote JSON válido.",
      );
    } finally {
      setReading(false);
    }
  }

  async function apply() {
    if (!preview || !confirmed || locked || !total) return;
    let revision = preview.revision,
      saved = 0;
    try {
      for (const [i, packet] of preview.batches.entries()) {
        setProgress(`Salvando lote ${i + 1} de ${preview.batches.length}…`);
        const result = await save(
          "import-catalog",
          { packet, revision, confirm: true },
          "",
          false,
        );
        revision = result.revision;
        saved += countRecords(packet);
      }
      show(null);
      message(
        `Importação concluída em ${config.name}. ${saved} ${saved === 1 ? "cadastro adicionado" : "cadastros adicionados"}.`,
      );
    } catch {
      setPreview(undefined);
      setError(
        `${saved} cadastros confirmados. Atualize a página e selecione o arquivo novamente para conferir o que falta.`,
      );
    } finally {
      setProgress("");
    }
  }

  return (
    <>
      <input
        ref={picker}
        type="file"
        hidden
        aria-label="Pacote de cadastros do Lizzo"
        accept=".json,application/json"
        disabled={locked}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void inspect(file);
        }}
      />
      <button
        className="outline"
        disabled={locked}
        onClick={() => picker.current?.click()}
      >
        <FileUp />{" "}
        {filename ? "Trocar pacote .json" : "Selecionar pacote .json"}
      </button>
      {filename && <small>{filename}</small>}
      <p>
        Até 10 mil cadastros e 10 MB. Você confere os dados antes do envio.
        Saldos positivos geram entradas no estoque.
      </p>
      {reading && <p role="status">Conferindo o arquivo…</p>}
      {preview && (
        <>
          <div className="transfer-counts" aria-label="Novos cadastros">
            {sections.map((k) => (
              <div key={k}>
                <small>{labels[k]}</small>
                <b>{preview.added[k]}</b>
              </div>
            ))}
          </div>
          <p role="status">
            {preview.skipped === 0
              ? "Nenhuma duplicidade encontrada."
              : preview.skipped === 1
                ? "Um registro idêntico ignorado."
                : `${preview.skipped} registros idênticos ignorados.`}{" "}
            {total === 0 && "Nenhum cadastro novo."}
          </p>
          {total > 0 && (
            <>
              <RecordSample preview={preview} />
              {preview.batches.length > 1 && (
                <p>
                  São {preview.batches.length} lotes de até {batchSize}{" "}
                  cadastros. Se o envio parar, os lotes concluídos permanecem
                  salvos.
                </p>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  disabled={locked}
                  checked={confirmed}
                  onChange={(e) => confirm(e.target.checked)}
                />{" "}
                Confirmo a inclusão em {config.name}.
              </label>
              <button
                className="primary"
                disabled={
                  locked || !confirmed || preview.revision !== s.revision
                }
                onClick={apply}
              >
                {progress ||
                  `Importar ${total} ${total === 1 ? "cadastro" : "cadastros"}`}
              </button>
              {!progress && preview.revision !== s.revision && (
                <p role="alert">
                  Os dados mudaram. Selecione o arquivo novamente.
                </p>
              )}
            </>
          )}
        </>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function ExportPanel() {
  const { s } = useUI();
  const { config } = s.org;
  const [selected, setSelected] = useState<Section[]>([]);
  const [error, setError] = useState("");
  const available = sections.filter((k) =>
    config.enabled.includes(modulesFor[k]),
  );
  if (!hasFeature(config, "exports") || !config.enabled.includes("reports"))
    return (
      <p>
        Ative Relatórios e a função de exportação nas configurações para baixar
        os dados.
      </p>
    );
  function download() {
    setError("");
    const data = exportPacket(s.entries, selected);
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    if (!countRecords(data))
      return setError("Não há cadastros ativos na seleção.");
    if (blob.size > maxBytes || countRecords(data) > maxRecords)
      return setError(
        "O pacote excede 10 MB ou 10 mil cadastros. Exporte uma categoria de cada vez.",
      );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `cadastros-${today()}.lizzo.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <>
      <p>
        Escolha os cadastros ativos. Selecione fornecedores junto com produtos
        para manter os vínculos. Os itens de uma grade saem como produtos
        individuais.
      </p>
      {available.map((k) => (
        <label className="check" key={k}>
          <input
            type="checkbox"
            checked={selected.includes(k)}
            onChange={(e) =>
              setSelected(
                e.target.checked
                  ? [...selected, k]
                  : selected.filter((v) => k !== v),
              )
            }
          />
          {labels[k]} (
          {
            s.entries.filter(
              (e) => e.kind === modulesFor[k] && e.status !== "Arquivado",
            ).length
          }
          )
        </label>
      ))}
      <button
        className="primary"
        disabled={!selected.length}
        onClick={download}
      >
        <Download /> Baixar pacote .json
      </button>
      <p>
        Guarde o arquivo em local protegido. Ele pode conter dados pessoais.
        Vendas, contas, imagens, acessos e conversas ficam fora do pacote.
      </p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

export function TransferDialog() {
  const { s, busy } = useUI();
  const [exporting, setExporting] = useState(false);
  const [reading, setReading] = useState(false);
  return (
    <Dialog title="Importar e exportar" wide>
      <div className="stack transfer-panel">
        <div className="tab-buttons">
          <button
            disabled={busy || reading}
            className={!exporting ? "selected" : ""}
            aria-pressed={!exporting}
            onClick={() => setExporting(false)}
          >
            <FileUp /> Importar
          </button>
          <button
            disabled={busy || reading}
            className={exporting ? "selected" : ""}
            aria-pressed={exporting}
            onClick={() => setExporting(true)}
          >
            <Download /> Exportar
          </button>
        </div>
        <div>
          <small>{exporting ? "Origem" : "Destino"}</small>
          <h3>{s.org.config.name}</h3>
        </div>
        {exporting ? (
          <ExportPanel />
        ) : (
          <ImportPanel reading={reading} setReading={setReading} />
        )}
        <div className="transfer-help">
          <strong>Base Firebird (.fdb)</strong>
          <p>
            Em um computador com o projeto e Docker, rode{" "}
            <code>npm run fdb</code>. No conversor local,{" "}
            {exporting
              ? "selecione o pacote baixado para gerar uma base Firebird 3."
              : "abra uma cópia da base Firebird 3 ou 4, associe as colunas e baixe o pacote para importar aqui."}
          </p>
          <a
            href="http://127.0.0.1:5195/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir conversor local <ExternalLink size={15} />
          </a>
        </div>
      </div>
    </Dialog>
  );
}
