import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";

const read = (file) => readFileSync(file, "utf8");
const folders = (path) =>
  readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

const specifications = folders("specs").map((name) => ({
  name,
  text: read("specs/" + name + "/spec.md"),
}));

test("Os links locais e as imagens dos guias apontam para caminhos existentes", () => {
  const files = [
    "README.md",
    "AGENTS.md",
    "ARCHITECTURE.md",
    "CONTRIBUTING.md",
    ".specify/memory/constitution.md",
    ".github/pull_request_template.md",
  ];
  for (const dir of ["docs", "specs", "supabase"]) {
    for (const name of readdirSync(dir, { recursive: true })) {
      if (name.endsWith(".md")) files.push(join(dir, name));
    }
  }
  const missing = new Set();
  // Confira os arquivos do repositório sem consultar serviços externos ou âncoras do GitHub.
  const links = /(?:\]\(|\b(?:src|href)=["'])([^\s"'()]+)(?=[)"'])/g;
  for (const file of files) {
    for (const [, link] of read(file).matchAll(links)) {
      if (/^(?:[a-z]+:|\/\/|#)/i.test(link)) continue;
      const target = decodeURIComponent(link.split(/[?#]/)[0]);
      if (!existsSync(resolve(dirname(file), target)))
        missing.add(file + " → " + link);
    }
  }
  assert.deepEqual([...missing], []);
});

test("As especificações têm ID único, índice, critérios e evidências", () => {
  const index = read("specs/README.md");
  const ids = new Set();
  for (const { name, text } of specifications) {
    assert.match(name, /^\d{3}-[a-z0-9-]+$/);
    const id = name.slice(0, 3);
    assert.ok(!ids.has(id), "ID repetido em " + name);
    ids.add(id);
    assert.ok(
      index.includes("](" + name + "/spec.md)"),
      "Falta no índice " + name,
    );
    assert.ok(text.startsWith("# Especificação " + id + " · "), name);
    assert.ok(text.includes("| Dado | Quando | Então |"), name);
    assert.match(text, /\]\(\.\.\/\.\.\/(?:apps|packages)\//, name);
    assert.match(text, /\]\(\.\.\/\.\.\/tests\//, name);
  }
});

test("Cada área da interface e da API aparece nas especificações", () => {
  const all = specifications.map(({ text }) => text).join("\n");
  const missing = [];
  for (const dir of ["apps/web/src/features", "apps/api/src/modules"]) {
    for (const area of folders(dir)) {
      const path = dir + "/" + area + "/";
      if (!all.includes("](../../" + path)) missing.push(path);
    }
  }
  assert.deepEqual(missing, []);
});

test("Entregas a partir da 026 incluem requisitos, plano, tarefas e critérios mensuráveis", () => {
  for (const { name, text } of specifications) {
    const id = name.slice(0, 3);
    // As 25 especificações originais são o inventário da base anterior ao Spec Kit.
    if (Number(id) < 26) continue;
    const plan = read("specs/" + name + "/plan.md");
    const tasks = read("specs/" + name + "/tasks.md");
    assert.ok(plan.startsWith("# Plano " + id + " · "), name);
    assert.ok(tasks.startsWith("# Tarefas " + id + " · "), name);
    assert.match(text, /\bFR-\d{3}\b/, name);
    assert.match(text, /\bSC-\d{3}\b/, name);
    const ids = [...tasks.matchAll(/^- \[[ xX]\] (T\d{3})\b/gm)].map(
      (match) => match[1],
    );
    assert.ok(ids.length > 0, name);
    assert.equal(
      ids.length,
      new Set(ids).size,
      "Tarefas duplicadas em " + name,
    );
    assert.doesNotMatch(
      [text, plan, tasks].join("\n"),
      /\[NEEDS CLARIFICATION|\[Nome do fluxo\]|\[DATE\]/,
      name,
    );
  }
});

test("O Spec Kit tem integração Codex, constituição e modelos locais versionáveis", () => {
  const settings = JSON.parse(read(".specify/integration.json"));
  assert.equal(settings.default_integration, "codex");
  const manifest = JSON.parse(
    read(".specify/integrations/codex.manifest.json"),
  );
  for (const file of Object.keys(manifest.files))
    assert.ok(existsSync(file), file);
  assert.match(
    read(".specify/memory/constitution.md"),
    /^# Constituição de engenharia do Lizzo/,
  );
  for (const type of ["spec", "plan", "tasks"]) {
    assert.ok(
      read(".specify/templates/overrides/" + type + "-template.md").length >
        150,
      type,
    );
  }
});
