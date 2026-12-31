import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { isBuiltin } from "node:module";
import { relative, resolve, sep } from "node:path";
import { test } from "node:test";
import ts from "typescript";

const read = (file) => readFileSync(file, "utf8");
const root = process.cwd();
const layers = {
  "packages/contracts": [],
  "packages/domain": ["packages/contracts"],
  "apps/web": ["packages/contracts", "packages/domain"],
  "apps/api": ["packages/contracts", "packages/domain"],
  app: ["apps/web", "apps/api"],
};
const owner = (file) =>
  Object.keys(layers).find((dir) => file.startsWith(dir + "/"));
const sources = Object.keys(layers).flatMap((dir) => {
  const path = dir === "app" ? dir : dir + "/src";
  return readdirSync(path, { recursive: true })
    .filter((file) => /\.(?:[cm]?[jt]sx?)$/.test(file))
    .map((file) => path + "/" + file.split(sep).join("/"));
});

const config = ts.readConfigFile("tsconfig.json", ts.sys.readFile);
const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
const cache = ts.createModuleResolutionCache(root, (file) => file, options);
const dependencies = new Map();
const errors = [];
for (const file of sources) {
  const source = ts.createSourceFile(
    file,
    read(file),
    ts.ScriptTarget.Latest,
    true,
  );
  const imports = [];
  const from = owner(file);
  const problem = (name) => errors.push(file + " → " + name);
  function check(specifier, typeOnly = false) {
    if (!specifier || !ts.isStringLiteralLike(specifier)) {
      problem("importação sem destino verificável");
      return;
    }
    const name = specifier.text;
    if (name.endsWith(".css")) return;
    if (
      from !== "apps/api" &&
      (isBuiltin(name) ||
        /^(pg|cloudflare:|drizzle-orm|@supabase\/|next\/(headers|server))/.test(
          name,
        ))
    )
      problem(name);
    if (
      from.startsWith("packages/") &&
      !/^(\.|@lizzo\/|zod(?:\/|$))/.test(name)
    )
      problem(name);
    if (!/^(\.|@\/|@lizzo\/|\/)/.test(name)) return;
    const { resolvedModule } = ts.resolveModuleName(
      name,
      resolve(file),
      options,
      ts.sys,
      cache,
    );
    if (!resolvedModule) return problem(name);
    const dest = relative(root, resolvedModule.resolvedFileName)
      .split(sep)
      .join("/");
    const to = owner(dest);
    if (
      from !== to &&
      (!layers[from].includes(to) || !name.startsWith("@lizzo/"))
    )
      problem(name);
    if (
      from === "app" &&
      to !== (file.startsWith("app/api/") ? "apps/api" : "apps/web")
    )
      problem(name);
    if (
      file.startsWith("apps/api/src/infrastructure/") &&
      dest.startsWith("apps/api/src/modules/")
    )
      problem(name);
    if (
      file.startsWith("apps/web/src/shared/") &&
      dest.startsWith("apps/web/src/features/")
    )
      problem(name);
    if (!typeOnly) imports.push(dest);
  }
  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const names = clause?.namedBindings;
      check(
        node.moduleSpecifier,
        clause?.isTypeOnly ||
          (!clause?.name &&
            names &&
            ts.isNamedImports(names) &&
            names.elements.length &&
            names.elements.every((n) => n.isTypeOnly)),
      );
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      check(node.moduleSpecifier, node.isTypeOnly);
    } else if (ts.isImportTypeNode(node)) {
      check(node.argument.literal, true);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
          node.expression.text === "require"))
    ) {
      check(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  dependencies.set(file, imports);
}

test("Web e API se comunicam por HTTP. Domínio e contratos são independentes das aplicações", () => {
  assert.deepEqual(errors, []);
});

test("As dependências de execução não formam ciclos", () => {
  const complete = new Set();
  const visiting = new Set();
  function walk(file) {
    if (complete.has(file)) return;
    if (visiting.has(file)) assert.fail([...visiting, file].join(" → "));
    visiting.add(file);
    for (const next of dependencies.get(file) || []) walk(next);
    visiting.delete(file);
    complete.add(file);
  }
  sources.forEach(walk);
});

test("A entrada de cada rota delega ao controlador correspondente", () => {
  const routes = sources.filter((f) => f.endsWith("/route.ts"));
  assert.ok(routes.length);
  for (const file of routes) {
    const imports = dependencies.get(file);
    assert.equal(imports.length, 1, file);
    assert.match(
      imports[0],
      /^apps\/api\/src\/modules\/.+\.controller\.ts$/,
      file,
    );
  }
});
