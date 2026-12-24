import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { z } from "zod";

export function adminSql(input, password) {
  const email = z.string().trim().max(254).email().parse(input).toLowerCase();
  if (password.length < 12 || password.length > 128)
    throw new Error("A senha deve ter de 12 a 128 caracteres.");
  const id = randomUUID();
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32, {
    N: 16384,
    r: 8,
    p: 5,
    maxmem: 32 * 1024 * 1024,
  });
  // Os campos interpolados são UUID, inteiros ou hexadecimais gerados localmente.
  const mailHex = Buffer.from(email, "utf8").toString("hex");
  return `begin;
insert into lizzo_app.accounts(id, name, email, salt, hash, created)
values ('${id}', 'Titular Lizzo', convert_from(decode('${mailHex}', 'hex'), 'UTF8'),
        '${salt.toString("hex")}', '${hash.toString("hex")}', ${Date.now()});
insert into lizzo_app.stage_admin(slot, "user", created)
values (1, '${id}', ${Date.now()});
commit;`;
}
