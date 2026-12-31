import { validNewPassword } from "@lizzo/contracts/auth/password-policy";
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import { z } from "zod";

export function adminSql(input, password, options = { slot: 1 }) {
  const slot = z.union([z.literal(1), z.literal(2)]).parse(options.slot);
  const name =
    slot === 2
      ? z
          .string()
          .trim()
          .min(2)
          .max(120)
          .regex(/^[^\p{Cc}]+$/u)
          .parse(options.name)
      : "Titular Lizzo";
  const email = z.string().trim().max(254).email().parse(input).toLowerCase();
  z.string().refine(validNewPassword).parse(password);
  const id = randomUUID();
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 32, {
    N: 16384,
    r: 8,
    p: 5,
    maxmem: 32 * 1024 * 1024,
  });
  // Nunca interpolar texto fornecido pelo operador como instrução SQL.
  const literal = (value) =>
    `convert_from(decode('${Buffer.from(value, "utf8").toString("hex")}', 'hex'), 'UTF8')`;
  const created = Date.now();
  const guard =
    slot === 2
      ? `do $lizzo$
begin
  if to_regclass('lizzo_app.stage_admin_user_uq') is null then
    raise exception 'Execute primeiro 08_segundo_fundador.sql.';
  end if;
  if not exists (select 1 from lizzo_app.stage_admin where slot=1) then
    raise exception 'Cadastre primeiro o titular original.';
  end if;
  if exists (select 1 from lizzo_app.stage_admin where slot=2) then
    raise exception 'A segunda vaga já está ocupada. Nenhuma conta foi alterada.';
  end if;
  if exists (select 1 from lizzo_app.accounts where lower(email)=${literal(email)}) then
    raise exception 'E-mail já cadastrado. Use um endereço exclusivo para o fundador.';
  end if;
end
$lizzo$;
`
      : "";
  return `begin;
${guard}insert into lizzo_app.accounts(id, name, email, salt, hash, created)
values ('${id}', ${literal(name)}, ${literal(email)},
        '${salt.toString("hex")}', '${hash.toString("hex")}', ${created});
insert into lizzo_app.stage_admin(slot, "user", created)
values (${slot}, '${id}', ${created});
commit;`;
}
