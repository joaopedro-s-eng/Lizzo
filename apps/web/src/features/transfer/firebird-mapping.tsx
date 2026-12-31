import { useState } from "react";
import type {
  Catalog,
  Mapping,
  SourceTable,
} from "@lizzo/contracts/transfer/firebird";
import type { Section } from "@lizzo/contracts/transfer/packet";
import {
  associate,
  matchTables,
  mappingReady,
  sectionNames,
} from "@lizzo/domain/transfer/mapping";

const fieldNames: Record<string, string> = {
  nome: "Nome",
  categoria: "Categoria",
  observacoes: "Observações",
  preco: "Preço de venda",
  custo: "Custo",
  saldo: "Saldo inicial",
  minimo: "Estoque mínimo",
  sku: "SKU",
  gtin: "GTIN",
  telefone: "Telefone",
  email: "E-mail",
  endereco: "Endereço",
  lote: "Lote",
  validade: "Validade",
  marca: "Marca",
  unidade: "Unidade",
  fornecedor: "Fornecedor",
};

function Options({ values }: { values: string[] }) {
  return values.map((name) => (
    <option value={name} key={name}>
      {name}
    </option>
  ));
}

export function FirebirdMapping({
  info,
  allowed,
  disabled,
  onPreview,
}: {
  info: Catalog;
  allowed: Section[];
  disabled: boolean;
  onPreview: (mapping: Mapping) => void;
}) {
  const [mapping, setMapping] = useState(() => matchTables(info, allowed));
  function change(key: Section, selection?: SourceTable) {
    const next = { ...mapping };
    if (selection) next[key] = selection;
    else delete next[key];
    setMapping(next);
  }
  return (
    <div className="stack fdb-mapping">
      <p>
        Escolha as tabelas e confira as colunas. Se a origem tiver várias lojas,
        filtre cada tabela pelo código da empresa correta.
      </p>
      {allowed.map((section) => {
        const spec = mapping[section];
        const columns = spec ? info.tables[spec.table] : [];
        const missing = Object.keys(info.model[section]).some(
          (field) => info.required.includes(field) && !spec?.fields[field],
        );
        return (
          <fieldset key={section} disabled={disabled} className="transfer-help">
            <legend>{sectionNames[section]}</legend>
            <label>
              Tabela de origem
              <select
                value={spec?.table ?? ""}
                onChange={(e) =>
                  change(
                    section,
                    e.target.value
                      ? associate(info, section, e.target.value)
                      : undefined,
                  )
                }
              >
                <option value="">Não importar</option>
                <Options values={Object.keys(info.tables)} />
              </select>
            </label>
            {spec && (
              <>
                <div className="fdb-fields">
                  <label>
                    Coluna da empresa
                    <select
                      value={spec.company?.column ?? ""}
                      onChange={(e) =>
                        change(section, {
                          ...spec,
                          company: e.target.value
                            ? { column: e.target.value, value: "" }
                            : undefined,
                        })
                      }
                    >
                      <option value="">Tabela de uma única empresa</option>
                      <Options values={columns} />
                    </select>
                  </label>
                  {spec.company && (
                    <label>
                      Código na origem
                      <input
                        maxLength={100}
                        required
                        value={spec.company.value}
                        onChange={(e) =>
                          change(section, {
                            ...spec,
                            company: {
                              column: spec.company!.column,
                              value: e.target.value,
                            },
                          })
                        }
                      />
                    </label>
                  )}
                </div>
                <details key={spec.table} open={missing || undefined}>
                  <summary>
                    Colunas associadas · {Object.keys(spec.fields).length} de{" "}
                    {Object.keys(info.model[section]).length}
                  </summary>
                  <div className="fdb-fields">
                    {Object.keys(info.model[section]).map((field) => (
                      <label key={field}>
                        {fieldNames[field] ?? field}
                        {info.required.includes(field) ? " *" : ""}
                        <select
                          value={spec.fields[field] ?? ""}
                          onChange={(e) => {
                            const fields = { ...spec.fields };
                            if (e.target.value) fields[field] = e.target.value;
                            else delete fields[field];
                            change(section, { ...spec, fields });
                          }}
                        >
                          <option value="">
                            {info.required.includes(field)
                              ? "Selecione a coluna"
                              : "Ignorar"}
                          </option>
                          <Options values={columns} />
                        </select>
                      </label>
                    ))}
                  </div>
                </details>
              </>
            )}
          </fieldset>
        );
      })}
      <p>
        O conversor receberá a cópia outra vez para extrair apenas os campos
        escolhidos. Confira a prévia antes de salvar.
      </p>
      <button
        className="primary"
        disabled={disabled || !mappingReady(info, mapping, allowed)}
        onClick={() => onPreview(mapping)}
      >
        Gerar prévia
      </button>
    </div>
  );
}
