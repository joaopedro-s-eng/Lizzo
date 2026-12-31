import { spawn, execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const image = "lizzo-firebird:local";
const root = import.meta.dirname;
const mib = 1024 * 1024;
const assets = new Map([
  ["/", ["text/html", readFileSync(root + "/index.html")]],
  ["/client.js", ["text/javascript", readFileSync(root + "/client.js")]],
  ["/style.css", ["text/css", readFileSync(root + "/style.css")]],
]);

export function buildConverter() {
  execFileSync("docker", ["build", "--target", "local", "-t", image, root], { stdio: "inherit" });
}

// O processo recebe apenas os bytes selecionados. O disco do computador nunca é montado.
function convert(request, action, mapping) {
  return new Promise((resolve, reject) => {
    const job = spawn(
      "docker",
      [
        "run",
        "--rm",
        "-i",
        "--network",
        "none",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--pids-limit=64",
        "--memory=512m",
        "--cpus=1",
        "--tmpfs",
        "/tmp:rw,nodev,nosuid,noexec,size=320m",
        image,
      ],
      { timeout: 120000 },
    );
    const parts = [];
    let size = 0,
      detail = "";
    job.on("error", () => reject(Error("Docker indisponível.")));
    job.stdin.on("error", () => request.resume());
    request.on("aborted", () => job.kill());
    job.stdout.on("data", (bytes) => {
      size += bytes.length;
      if (size > 128 * mib) job.kill();
      else parts.push(bytes);
    });
    job.stderr.on("data", (chunk) => {
      if (detail.length < 512) detail += chunk;
    });
    job.on("close", (code) => {
      if (code === 0 && size && size <= 128 * mib)
        resolve(Buffer.concat(parts));
      else
        reject(
          Error(
            code === 2
              ? detail.slice(0, 300).trim()
              : "Falha na conversão. Verifique o Docker, a versão do Firebird e a integridade da cópia.",
          ),
        );
    });
    job.stdin.write(JSON.stringify({ action, mapping }) + "\n");
    request.pipe(job.stdin);
  });
}

export function localServer() {
  let busy = false;
  return createServer(async (req, res) => {
    const host = "127.0.0.1:" + req.socket.localPort;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    const error = (code, text) =>
      res
        .writeHead(code, { "Content-Type": "text/plain; charset=utf-8" })
        .end(text);
    if (req.headers.host !== host) return error(403, "Endereço inválido.");
    if (req.method === "GET" && assets.has(req.url)) {
      const [type, bytes] = assets.get(req.url);
      return res
        .writeHead(200, { "Content-Type": type + "; charset=utf-8" })
        .end(bytes);
    }
    if (
      req.method !== "POST" ||
      !["/inspect", "/import", "/export"].includes(req.url)
    )
      return error(404, "Rota inválida.");
    if (
      req.headers.origin !== "http://" + host ||
      req.headers["x-lizzo-converter"] !== "1"
    )
      return error(403, "Origem inválida.");
    if (busy) return error(409, "Aguarde o fim da conversão.");
    const action = req.url.slice(1);
    const size = Number(req.headers["content-length"]);
    if (
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > (action === "export" ? 10 : 128) * mib
    )
      return error(413, "Confira o tamanho do arquivo.");
    busy = true;
    try {
      let mapping;
      if (action === "import") {
        try {
          mapping = JSON.parse(decodeURIComponent(req.headers["x-lizzo-map"]));
        } catch {
          return error(400, "Selecione as colunas da base.");
        }
      }
      const bytes = await convert(req, action, mapping);
      const type =
        action === "export" ? "application/octet-stream" : "application/json";
      res.writeHead(200, { "Content-Type": type }).end(bytes);
    } catch (e) {
      error(422, e.message);
    } finally {
      busy = false;
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    buildConverter();
    const server = localServer();
    server.on("error", () => {
      console.error("Não foi possível abrir a porta local 5195.");
      process.exitCode = 1;
    });
    server.listen(5195, "127.0.0.1", () =>
      console.log(
        "Abra http://127.0.0.1:5195/ para converter. Encerre com Ctrl+C.",
      ),
    );
  } catch {
    console.error(
      "Não foi possível preparar o conversor. Confira se o Docker está em execução.",
    );
    process.exitCode = 1;
  }
}
