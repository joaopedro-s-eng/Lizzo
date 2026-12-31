"use client";

import { useRef, useState } from "react";
import { Download, FileUp } from "lucide-react";
import { sectionNames as labels } from "@lizzo/domain/transfer/mapping";
import { downloadFile } from "./firebird-client";
import { useConversion } from "./use-conversion";
import { FirebirdImport } from "./firebird-import";
import { formatMoney, numeric } from "@lizzo/domain/format/money";
import { hasFeature } from "@lizzo/domain/companies/modules";
import { today } from "@lizzo/domain/format/dates";
import {
  batchSize,
  maxBytes,
  maxRecords,
  modulesFor,
  sections,
  type Section,
} from "@lizzo/contracts/transfer/packet";
import { countRecords, planTransfer } from "@lizzo/domain/transfer/plan";
import { exportPacket } from "@lizzo/domain/transfer/export";
import { Dialog } from "../../shared/ui/dialog";
import { useUI } from "../../shared/context/workspace";
import "./transfer.css";

type Reading = { reading: boolean; setReading: (active: boolean) => void };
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

function ImportPanel({ reading, setReading }: Reading) {
  const { s, busy, save, show, message } = useUI();
  const { config } = s.org;
  const [preview, setPreview] = useState<Preview>();
  const [confirmed, confirm] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [filename, setFilename] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const [firebird, setFirebird] = useState(false);
  const locked = busy || reading || !!progress;
  const total = preview
    ? Object.values(preview.added).reduce((n, v) => n + v, 0)
    : 0;

  function reset() {
    setPreview(undefined);
    setError("");
    setFilename("");
    confirm(false);
  }
  function load(raw: unknown) {
    setPreview({
      ...planTransfer(raw, s.entries, config),
      revision: s.revision,
    });
  }
  async function inspect(file: File) {
    reset();
    setFilename(file.name);
    setReading(true);
    try {
      if (!/\.json$/i.test(file.name))
        throw Error("Escolha um pacote .json ou selecione a opção Firebird.");
      if (file.size > maxBytes) throw Error("O pacote deve ter até 10 MB.");
      const raw: unknown = JSON.parse(
        (await file.text()).replace(/^\uFEFF/, ""),
      );
      load(raw);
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
      <div
        className="fdb-actions"
        role="group"
        aria-label="Formato de importação"
      >
        <button
          className={firebird ? "outline" : "primary"}
          aria-pressed={!firebird}
          disabled={locked}
          onClick={() => {
            if (firebird) {
              reset();
              setFirebird(false);
            }
          }}
        >
          Pacote JSON
        </button>
        <button
          className={firebird ? "primary" : "outline"}
          aria-pressed={firebird}
          disabled={locked || !s.firebirdOrigin}
          onClick={() => {
            if (!firebird) {
              reset();
              setFirebird(true);
            }
          }}
        >
          Firebird (.fdb){!s.firebirdOrigin && " · Em breve"}
        </button>
      </div>
      {firebird && s.firebirdOrigin ? (
        <FirebirdImport
          {...{ locked, setReading, setError, reset, load }}
          preview={!!preview}
        />
      ) : (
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
        </>
      )}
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

function ExportPanel({ reading, setReading }: Reading) {
  const { s } = useUI();
  const { config } = s.org;
  const [selected, setSelected] = useState<Section[]>([]);
  const [error, setError] = useState("");
  const { working, run, cancel } = useConversion(setReading, setError);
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
  function download(firebird = false) {
    setError("");
    const data = exportPacket(s.entries, selected);
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    if (!countRecords(data))
      return setError("Não há cadastros ativos na seleção.");
    if (blob.size > maxBytes || countRecords(data) > maxRecords)
      return setError(
        "O pacote excede 10 MB ou 10 mil cadastros. Exporte uma categoria de cada vez.",
      );
    if (!firebird) return downloadFile(blob, `cadastros-${today()}.lizzo.json`);
    void run({ action: "export", packet: data, selected }, (result) => {
      if (result.action === "export")
        downloadFile(result.data, `cadastros-${today()}.fdb`);
    });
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
            disabled={reading}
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
      {s.firebirdOrigin && (
        <p>
          Para gerar o .fdb, somente os cadastros selecionados serão enviados ao
          conversor em <b>{s.firebirdOrigin}</b>. O arquivo é temporário.
        </p>
      )}
      <div className="fdb-actions">
        <button
          className="primary"
          disabled={reading || !selected.length}
          onClick={() => download()}
        >
          <Download /> Baixar pacote .json
        </button>
        <button
          className="outline"
          disabled={reading || !selected.length || !s.firebirdOrigin}
          onClick={() => download(true)}
        >
          <Download />
          {s.firebirdOrigin
            ? "Gerar e baixar .fdb"
            : "Firebird (.fdb) · Em breve"}
        </button>
      </div>
      {working && (
        <div className="fdb-actions">
          <span role="status">Gerando a base…</span>
          <button className="outline" onClick={cancel}>
            Cancelar
          </button>
        </div>
      )}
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
          <ExportPanel reading={reading} setReading={setReading} />
        ) : (
          <ImportPanel reading={reading} setReading={setReading} />
        )}
        {!s.firebirdOrigin && (
          <p>
            O conversor online ainda não está ativo. A transferência por pacote
            JSON continua disponível.
          </p>
        )}
      </div>
    </Dialog>
  );
}
