import type {
  Catalog,
  Mapping,
  SourceTable,
} from "@lizzo/contracts/transfer/firebird";
import type { Section } from "@lizzo/contracts/transfer/packet";

export const sectionNames = {
  fornecedores: "Fornecedores",
  clientes: "Clientes",
  produtos: "Produtos",
};

// Uma coluna que parece identificar lojas exige uma decisão explícita antes da leitura.
export function associate(
  info: Catalog,
  section: Section,
  table: string,
): SourceTable {
  const columns = info.tables[table];
  const fields: Record<string, string> = {};
  for (const field of Object.keys(info.model[section])) {
    const column = columns.find(
      (name) => name.toUpperCase() === field.toUpperCase(),
    );
    if (column) fields[field] = column;
  }
  const column = columns.find((name) =>
    /^(EMPRESA_ID|ID_EMPRESA|COD_EMPRESA|FILIAL_ID|ID_FILIAL)$/i.test(name),
  );
  return { table, fields, company: column ? { column, value: "" } : undefined };
}

export function matchTables(info: Catalog, allowed: Section[]) {
  const initial: Mapping = {};
  for (const section of allowed) {
    const table = Object.keys(info.tables).find(
      (name) => name.toLowerCase() === section,
    );
    if (table) initial[section] = associate(info, section, table);
  }
  return initial;
}

export function mappingReady(
  info: Catalog,
  mapping: Mapping,
  allowed: Section[],
) {
  const selected = Object.keys(mapping) as Section[];
  return (
    selected.length > 0 &&
    selected.every((section) => {
      const spec = mapping[section];
      if (
        !allowed.includes(section) ||
        !spec ||
        !Object.hasOwn(info.tables, spec.table)
      )
        return false;
      const columns = info.tables[spec.table];
      if (
        spec.company &&
        (!columns.includes(spec.company.column) || !spec.company.value.trim())
      )
        return false;
      return Object.keys(info.model[section]).every((field) =>
        spec.fields[field]
          ? columns.includes(spec.fields[field])
          : !info.required.includes(field),
      );
    })
  );
}
