import {
  passwordRange,
  validNewPassword,
  passwordHint,
} from "@lizzo/contracts/auth/password-policy";
import { randomBytes } from "node:crypto";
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
  const second = process.argv.includes("--segundo");
  const byEmail = second && process.argv.includes("--por-email");
  const name = second ? await rl.question("Nome do segundo fundador: ") : "";
  const email = await rl.question(
    second
      ? "E-mail exclusivo do segundo fundador: "
      : "E-mail do titular do Lizzo: ",
  );
  let secret;
  if (byEmail) {
    // Ninguém precisa conhecer a senha inicial. O link é solicitado na tela de login.
    secret = randomBytes(48).toString("base64url");
    console.log(
      "Depois de executar o SQL, o novo fundador deve usar Esqueci minha senha no Lizzo. Este comando não envia e-mail.",
    );
  } else {
    hidden = true;
    process.stdout.write(`Senha exclusiva de ${passwordRange} (oculta): `);
    secret = await rl.question("");
    if (!validNewPassword(secret)) {
      throw new RangeError("\n" + passwordHint);
    }
    process.stdout.write("\nConfirme a senha: ");
    const confirm = await rl.question("");
    process.stdout.write("\n");
    if (secret !== confirm) throw new RangeError("As senhas não coincidem.");
  }
  const sql = adminSql(email, secret, second ? { slot: 2, name } : undefined);
  console.log(
    "Copie somente de BEGIN a COMMIT para o SQL Editor. O resultado contém dados privados.",
  );
  console.log(sql);
} catch (error) {
  console.error(
    error instanceof RangeError
      ? error.message
      : "Confira o nome e o e-mail. Nenhum SQL foi gerado.",
  );
  process.exitCode = 1;
} finally {
  rl.close();
}
