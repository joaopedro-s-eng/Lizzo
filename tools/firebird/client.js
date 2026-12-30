"use strict";

const byId = (id) => document.getElementById(id);
const names = {
  produtos: "Produtos",
  clientes: "Clientes",
  fornecedores: "Fornecedores",
  nome: "Nome",
  categoria: "Categoria",
  observacoes: "Observações",
  preco: "Preço de venda",
  custo: "Custo",
  saldo: "Saldo inicial",
  minimo: "Estoque mínimo",
  sku: "SKU",
  gtin: "Código de barras (GTIN)",
  telefone: "Telefone",
  email: "E-mail",
  endereco: "Endereço",
  lote: "Lote",
  validade: "Validade",
  marca: "Marca",
  unidade: "Unidade",
  fornecedor: "Nome do fornecedor",
};

function status(text, error = false) {
  const output = byId("status");
  output.hidden = !text;
  output.classList.toggle("error", error);
  output.textContent = text;
}

for (const mode of ["read", "write"]) {
  byId(mode + "-tab").onclick = () => {
    for (const key of ["read", "write"]) {
      byId(key).hidden = key !== mode;
      byId(key + "-tab").setAttribute("aria-pressed", String(key === mode));
    }
    status("");
  };
}

function field(parent, label, options, key, blank, required = false) {
  const wrapper = document.createElement("label");
  wrapper.textContent = label + (required ? " *" : "");
  const select = document.createElement("select");
  select.required = required;
  select.name = key;
  select.add(new Option(blank, ""));
  for (const name of options) {
    select.add(new Option(name, name, false, name === key.toUpperCase()));
  }
  wrapper.append(select);
  parent.append(wrapper);
  return select;
}

function companyFilter(parent, options) {
  const filter = field(
    parent,
    "Coluna da empresa",
    options,
    "company",
    "Tabela de uma só empresa",
  );
  filter.value =
    options.find((col) =>
      /^(EMPRESA_ID|ID_EMPRESA|COD_EMPRESA|FILIAL_ID|ID_FILIAL)$/i.test(col),
    ) ?? "";
  const label = document.createElement("label");
  label.textContent = "Código da empresa na origem";
  const code = document.createElement("input");
  code.maxLength = 100;
  label.append(code);
  parent.append(label);
  filter.onchange = () => {
    code.required = !!filter.value;
    label.hidden = !filter.value;
    code.value = "";
  };
  filter.onchange();
}

function renderMapping({ tables, model, required }) {
  const groups = byId("groups");
  groups.replaceChildren();
  if (!Object.keys(tables).length)
    throw Error("A base não contém tabelas compatíveis.");
  for (const [section, fields] of Object.entries(model)) {
    const group = document.createElement("fieldset");
    const legend = document.createElement("legend");
    legend.textContent = names[section];
    group.append(legend);
    const table = field(
      group,
      "Tabela de origem",
      Object.keys(tables),
      section,
      "Não importar",
    );
    const columns = document.createElement("div");
    columns.className = "columns";
    const filter = document.createElement("div");
    filter.className = "columns";
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    details.append(summary, columns);
    group.append(filter, details);
    table.onchange = () => {
      columns.replaceChildren();
      filter.replaceChildren();
      details.hidden = !table.value;
      if (!table.value) return;
      companyFilter(filter, tables[table.value]);
      for (const key of Object.keys(fields)) {
        field(
          columns,
          names[key],
          tables[table.value],
          key,
          "Ignorar",
          required.includes(key),
        );
      }
      const selectors = [...columns.querySelectorAll("select")];
      const summarize = () => {
        const count = selectors.filter((el) => el.value).length;
        summary.textContent =
          "Colunas associadas · " + count + " de " + selectors.length;
      };
      columns.onchange = summarize;
      summarize();
      details.open = selectors.some((el) => !el.value);
    };
    table.onchange();
    groups.append(group);
  }
  byId("mapping").hidden = false;
}

function selectedColumns() {
  const mapping = {};
  for (const group of byId("groups").children) {
    const select = group.querySelector("select");
    if (!select.value) continue;
    const fields = {};
    const spec = { table: select.value, fields };
    for (const col of group.querySelectorAll(".columns select")) {
      if (!col.value) continue;
      if (col.name === "company")
        spec.company = {
          column: col.value,
          value: group.querySelector("input").value,
        };
      else fields[col.name] = col.value;
    }
    mapping[select.name] = spec;
  }
  return mapping;
}

function download(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}

async function convert(action, file, name) {
  const headers = { "x-lizzo-converter": "1" };
  if (action === "import")
    headers["x-lizzo-map"] = encodeURIComponent(
      JSON.stringify(selectedColumns()),
    );
  const inputs = document.querySelectorAll("input,select,button");
  for (const el of inputs) el.disabled = true;
  status("Processando neste computador…");
  try {
    const res = await fetch("/" + action, {
      method: "POST",
      headers,
      body: file,
    });
    if (!res.ok) throw Error(await res.text());
    if (action === "inspect") {
      renderMapping(await res.json());
      status("");
    } else {
      download(await res.blob(), name);
      status(
        action === "import"
          ? "Pacote pronto. No Lizzo, abra Configurações → Importar e exportar e selecione o arquivo baixado."
          : "Base Firebird 3 gerada. Confira os downloads do navegador.",
      );
    }
  } catch (e) {
    status(
      e instanceof TypeError
        ? "Verifique se o conversor local continua em execução."
        : e.message,
      true,
    );
  } finally {
    for (const el of inputs) el.disabled = false;
  }
}

byId("source").onchange = () => {
  byId("mapping").hidden = true;
  byId("groups").replaceChildren();
  const file = byId("source").files[0];
  if (file) void convert("inspect", file);
};
byId("read").onsubmit = (e) => {
  e.preventDefault();
  void convert("import", byId("source").files[0], "cadastros.lizzo.json");
};
byId("write").onsubmit = (e) => {
  e.preventDefault();
  void convert("export", byId("packet").files[0], "cadastros.fdb");
};
byId("model").onclick = () => {
  void convert(
    "export",
    JSON.stringify({ formato: "lizzo.cadastros.v1" }),
    "modelo-lizzo.fdb",
  );
};
