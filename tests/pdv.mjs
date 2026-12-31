import { buildSync } from "esbuild";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";

// O Node executa as suítes no mesmo processo. O bundle em memória resolve os
// módulos TypeScript com as mesmas exportações públicas usadas pelos dois builds.
const files = readdirSync("tests/unit")
  .filter((name) => name.endsWith(".test.mjs"))
  .sort();
if (!files.length) throw Error("Nenhuma suíte de domínio encontrada.");
const { outputFiles } = buildSync({
  stdin: {
    contents: files.map((file) => 'import "./' + file + '";').join("\n"),
    resolveDir: resolve("tests/unit"),
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});

await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].contents).toString("base64")
);
