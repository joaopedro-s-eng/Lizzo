import { useRef, useState } from "react";
import { Download, FileUp } from "lucide-react";
import {
  maxDatabaseBytes,
  type Catalog,
} from "@lizzo/contracts/transfer/firebird";
import { modulesFor, sections } from "@lizzo/contracts/transfer/packet";
import { useUI } from "../../shared/context/workspace";
import { downloadFile } from "./firebird-client";
import { FirebirdMapping } from "./firebird-mapping";
import { useConversion } from "./use-conversion";

export function FirebirdImport({
  locked,
  setReading,
  setError,
  reset,
  preview,
  load,
}: {
  locked: boolean;
  setReading: (active: boolean) => void;
  setError: (message: string) => void;
  reset: () => void;
  preview: boolean;
  load: (data: unknown) => void;
}) {
  const { s } = useUI();
  const [file, setFile] = useState<File>();
  const [catalog, setCatalog] = useState<Catalog>();
  const input = useRef<HTMLInputElement>(null);
  const { working, run, cancel } = useConversion(setReading, setError);
  const allowed = sections.filter((section) =>
    s.org.config.enabled.includes(modulesFor[section]),
  );
  function select(next: File) {
    reset();
    setCatalog(undefined);
    setFile(undefined);
    if (
      !/\.fdb$/i.test(next.name) ||
      !next.size ||
      next.size > maxDatabaseBytes
    ) {
      setError("Selecione uma cópia .fdb de até 128 MB.");
      return;
    }
    setFile(next);
  }
  return (
    <div className="transfer-help">
      <strong>Firebird 3 e 4</strong>
      <p>
        Use uma cópia restaurada e autorizada de até 128 MB. A leitura envia o
        arquivo inteiro ao conversor em <b>{s.firebirdOrigin}</b>. Cada
        processamento usa uma cópia temporária.
      </p>
      <input
        type="file"
        accept=".fdb"
        hidden
        aria-label="Cópia do Firebird"
        ref={input}
        disabled={locked}
        onChange={(e) => {
          const next = e.target.files?.[0];
          e.target.value = "";
          if (next) select(next);
        }}
      />
      <div className="fdb-actions">
        <button
          className="outline"
          disabled={locked || !allowed.length}
          onClick={() => input.current?.click()}
        >
          <FileUp />
          {file ? "Trocar base" : "Selecionar .fdb"}
        </button>
        <button
          className="outline"
          disabled={locked}
          onClick={() =>
            run({ action: "template" }, (result) => {
              if (result.action === "template")
                downloadFile(result.data, "modelo-lizzo.fdb");
            })
          }
        >
          <Download />
          Baixar modelo vazio
        </button>
      </div>
      {!allowed.length && (
        <p>Ative Estoque, Clientes ou Fornecedores para importar.</p>
      )}
      {file && <small>{file.name}</small>}
      {file && !catalog && (
        <button
          className="primary"
          disabled={locked}
          onClick={() =>
            run({ action: "inspect", file }, (result) => {
              if (result.action !== "inspect") return;
              if (!Object.keys(result.data.tables).length)
                return setError("A cópia não contém tabelas compatíveis.");
              setCatalog(result.data);
            })
          }
        >
          Enviar cópia e ler tabelas
        </button>
      )}
      {file && catalog && (
        <div hidden={preview}>
          <FirebirdMapping
            info={catalog}
            allowed={allowed}
            disabled={locked}
            onPreview={(mapping) =>
              run({ action: "import", file, mapping }, (result) => {
                if (result.action === "import") load(result.data);
              })
            }
          />
        </div>
      )}
      {preview && (
        <button className="outline" disabled={locked} onClick={reset}>
          Revisar seleção
        </button>
      )}
      {working && (
        <div className="fdb-actions">
          <span role="status">Processando no conversor…</span>
          <button className="outline" onClick={cancel}>
            Cancelar
          </button>
        </div>
      )}
    </div>
  );
}
