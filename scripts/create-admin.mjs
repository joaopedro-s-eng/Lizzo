import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { adminSql } from "./admin-sql.mjs";

if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error("Use um terminal interativo para proteger a senha.");
  process.exit(1);
}
if (process.argv.includes("--reset")) {
  console.error(
    "Para redefinir a senha do titular, use Esqueci minha senha na tela de entrada.",
  );
  process.exit(1);
}
let hidden = false;
const output = new Writable({
  write(data, _, done) {
    if (!hidden) process.stdout.write(data);
    done();
  },
});
const rl = createInterface({
  input: process.stdin,
  output,
  terminal: true,
  historySize: 0,
});
rl.on("SIGINT", () => {
  rl.close();
  process.exit(130);
});
try {
  const email = await rl.question("E-mail do titular do Lizzo: ");
  hidden = true;
  process.stdout.write("Senha exclusiva de 12 a 128 caracteres (oculta): ");
  const secret = await rl.question("");
  process.stdout.write("\nConfirme a senha: ");
  const confirm = await rl.question("");
  process.stdout.write("\n");
  if (secret !== confirm) throw new Error("As senhas não coincidem.");
  console.log(
    "Copie somente de BEGIN a COMMIT para o SQL Editor. O resultado contém dados privados.",
  );
  console.log(adminSql(email, secret));
} catch {
  console.error(
    "Confira o e-mail, o tamanho da senha e a confirmação. Nenhum SQL foi gerado.",
  );
  process.exitCode = 1;
} finally {
  rl.close();
}
