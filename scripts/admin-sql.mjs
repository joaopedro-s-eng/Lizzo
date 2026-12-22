import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { z } from "zod";

export function adminSql(input, password, { reset = false } = {}) {
  const email = z.string().trim().max(254).email().parse(input).toLowerCase();
  if (password.length < 12 || password.length > 128)
    throw new Error("A senha deve ter de 12 a 128 caracteres.");
  const id = randomUUID();
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32, {
    N: 16384, r: 8, p: 5, maxmem: 32 * 1024 * 1024,
  });
  // Os campos interpolados são UUID, inteiros ou hexadecimais gerados localmente.
  const mailHex = Buffer.from(email, "utf8").toString("hex");
  if (reset) return `begin;
do $reset$
declare titular text;
begin
  select a.id into titular
  from lizzo_app.stage_admin adm join lizzo_app.accounts a on a.id=adm."user"
  where adm.slot=1 and a.email=convert_from(decode('${mailHex}', 'hex'), 'UTF8')
  for update of a;
  if titular is null then
    raise exception 'O e-mail não corresponde ao titular. Nada foi alterado.';
  end if;
  update lizzo_app.accounts
    set salt='${salt.toString("hex")}', hash='${hash.toString("hex")}'
    where id=titular;
  delete from lizzo_app.sessions where account=titular;
end
$reset$;
commit;`;
  return `begin;
insert into lizzo_app.accounts(id, name, email, salt, hash, created)
values ('${id}', 'Titular Lizzo', convert_from(decode('${mailHex}', 'hex'), 'UTF8'),
        '${salt.toString("hex")}', '${hash.toString("hex")}', ${Date.now()});
insert into lizzo_app.stage_admin(slot, "user", created)
values (1, '${id}', ${Date.now()});
commit;`;
}
