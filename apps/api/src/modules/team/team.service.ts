import {
  passwordMaxLength,
  validNewPassword,
} from "@lizzo/contracts/auth/password-policy";
import { z } from "zod";
import { database } from "@lizzo/api/runtime";
import { BusinessError, requireThat } from "@lizzo/domain/errors";
import {
  mainRegister,
  duties,
  type Seat,
  type Register,
} from "@lizzo/contracts/team/operators";
import { uid } from "@lizzo/domain/records/identity";
import type { Config } from "@lizzo/contracts/companies/config";
import type { Entry } from "@lizzo/contracts/records/entry";
import { currentTill } from "@lizzo/domain/finance/current-till";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

type Secret = { salt: string; hash: string; version: string };
type PrivateSeat = Seat & Secret;
export type Team = {
  owner?: Secret;
  people: PrivateSeat[];
  registers: Register[];
};
export const keyFor = (digest: string) => "seat:" + digest;
const norm = (v: string) =>
  v.trim().normalize("NFKC").toLocaleLowerCase("pt-BR");
const derive = (password: string, salt: string) =>
  scryptSync(password, Buffer.from(salt, "hex"), 32, {
    N: 16384,
    r: 8,
    p: 5,
    maxmem: 32 * 1024 * 1024,
  });
export function secret(password: unknown): Secret {
  const value = z.string().refine(validNewPassword).parse(password);
  const salt = randomBytes(16).toString("hex");
  return { salt, hash: derive(value, salt).toString("hex"), version: uid() };
}
export function publicSeat(p: PrivateSeat): Seat {
  return {
    id: p.id,
    name: p.name,
    code: p.code,
    role: p.role,
    modules: p.modules,
    rights: p.rights,
    active: p.active,
    layout: p.layout,
    appearance: p.appearance,
    employee: p.employee,
  };
}
export const readTeam = async (company: string): Promise<Team> => {
  const row = await database()
    .prepare(
      "SELECT data FROM entries WHERE company=? AND kind='team-private' AND id='team'",
    )
    .bind(company)
    .first<{ data: string }>();
  return row
    ? JSON.parse(row.data)
    : { people: [], registers: [{ ...mainRegister }] };
};
export async function workspaceIdentity(key: string, digest: string) {
  const row = await database()
    .prepare(
      "SELECT t.company,t.data,u.data AS seat FROM subscriptions s JOIN entries t ON t.company=s.company AND t.kind='team-private' AND t.id='team' LEFT JOIN entries u ON u.company=t.company AND u.kind='seat-session' AND u.id=? WHERE s.account=?",
    )
    .bind(keyFor(digest), key)
    .first<{ company: string; data: string; seat: string | null }>();
  if (!row) return;
  const team: Team = JSON.parse(row.data);
  if (!team.owner) return;
  const seat = row.seat ? JSON.parse(row.seat) : null;
  if (seat?.id === "owner" && seat.version === team.owner.version) return;
  const person = team.people.find(
    (p) => p.active && p.id === seat?.id && p.version === seat.version,
  );
  requireThat(person, "Identifique seu perfil para continuar.", 423);
  return { operator: publicSeat(person), company: row.company };
}
export function unlock(
  company: string,
  digest: string,
  team: Team,
  login: string,
  password: string,
) {
  const id = norm(login);
  const seat =
    id === "titular"
      ? team.owner
      : team.people.find(
          (p) => p.active && [norm(p.code), norm(p.name)].includes(id),
        );
  const test = derive(password, seat?.salt ?? "00".repeat(16));
  requireThat(
    seat && timingSafeEqual(test, Buffer.from(seat.hash, "hex")),
    "Nome, código ou senha incorretos.",
    403,
  );
  return authorize(
    company,
    digest,
    id === "titular" ? "owner" : (seat as PrivateSeat).id,
    seat.version,
  );
}
export function authorize(
  company: string,
  digest: string,
  id: string,
  version: string,
) {
  return database()
    .prepare(
      "INSERT INTO entries(company,id,kind,data) VALUES (?,?,'seat-session',?) ON CONFLICT(company,id) DO UPDATE SET data=excluded.data WHERE entries.kind='seat-session'",
    )
    .bind(company, keyFor(digest), JSON.stringify({ id, version }));
}
const name = z.string().trim().min(1).max(64);
export function editTeam(
  team: Team,
  op: string,
  body: Record<string, unknown>,
  config: Config,
  entries: Entry[],
): string {
  if (op === "protect") {
    requireThat(!team.owner, "O acesso já foi ativado.", 409);
    team.owner = secret(body.password);
    if (body.seat) {
      requireThat(
        (body.seat as { password?: unknown }).password !== body.password,
        "Escolha senhas diferentes para o titular e o operador.",
      );
      return "Titular · " + editTeam(team, "seat", body, config, entries);
    }
    return "Titular";
  }
  if (op === "register") {
    const v = z
      .object({ id: z.string().optional(), name, assigned: z.string().max(64) })
      .parse(body.register);
    const prior = team.registers.find((r) => r.id === v.id);
    requireThat(!v.id || prior, "Caixa não encontrado.");
    requireThat(
      !prior || !currentTill(entries, prior.id).open,
      "Feche o turno antes de alterar o caixa.",
      409,
    );
    requireThat(
      !team.registers.some(
        (r) => r.id !== v.id && norm(r.name) === norm(v.name),
      ),
      "Nome de caixa já utilizado.",
    );
    const cashier = team.people.find((p) => p.id === v.assigned && p.active);
    requireThat(
      !v.assigned ||
        (cashier?.modules.includes("finance") &&
          cashier.rights.includes("till")),
      "Escolha um operador ativo com acesso ao caixa.",
    );
    if (prior) Object.assign(prior, v);
    else team.registers.push({ ...v, id: uid() });
    return v.name + " · " + (cashier?.name || "Sem operador fixo");
  }
  requireThat(team.owner, "Ative os perfis primeiro.");
  const v = z
    .object({
      id: z.string().optional(),
      name,
      code: z
        .string()
        .trim()
        .regex(/^[a-zA-Z0-9._-]{1,32}$/),
      role: name,
      employee: z.string().uuid().optional(),
      active: z.boolean(),
      modules: z.array(z.string()).max(70),
      rights: z.array(z.string()).max(30),
      password: z.string().max(passwordMaxLength).optional(),
    })
    .parse(body.seat);
  const prior = team.people.find((p) => p.id === v.id);
  requireThat(!v.id || prior, "Operador inválido.");
  if (v.employee) {
    requireThat(
      entries.some(
        (e) =>
          e.kind === "staff" && e.id === v.employee && e.status !== "Arquivado",
      ) || prior?.employee === v.employee,
      "Pessoa indisponível na equipe.",
    );
    requireThat(
      !team.people.some((p) => p.id !== v.id && p.employee === v.employee),
      "Esta pessoa já tem um perfil de acesso.",
      409,
    );
  }
  const credentials = [norm(v.code), norm(v.name)];
  requireThat(
    !credentials.includes("titular") &&
      !team.people.some(
        (p) =>
          p.id !== v.id &&
          [norm(p.code), norm(p.name)].some((k) => credentials.includes(k)),
      ),
    "Este nome ou código já está em uso.",
  );
  requireThat(
    v.modules.every((k) => config.enabled.includes(k)) &&
      v.rights.every((k) => Object.hasOwn(duties, k)),
    "Confira os módulos e as permissões.",
  );
  if (prior && team.registers.some((r) => r.assigned === prior.id)) {
    requireThat(
      v.active && v.modules.includes("finance") && v.rights.includes("till"),
      "Retire o operador dos caixas antes de desativar seu acesso.",
    );
  }
  const auth =
    v.password || !prior
      ? secret(v.password)
      : { salt: prior.salt, hash: prior.hash, version: uid() };
  const result = {
    id: prior?.id || uid(),
    name: v.name,
    employee: v.employee,
    role: v.role,
    code: v.code,
    modules: v.modules,
    rights: v.rights,
    active: v.active,
    ...auth,
  };
  if (prior) Object.assign(prior, result);
  else team.people.push(result);
  return v.code + " · " + v.name + " · " + (v.active ? "Ativo" : "Desativado");
}
export function registersFor(
  team: Team,
  person: Seat | undefined,
  privileged: boolean,
) {
  return team.registers
    .filter(
      (r) => privileged || (person ? r.assigned === person.id : !r.assigned),
    )
    .map((r) => ({
      ...r,
      cashier: team.people.find((p) => p.id === r.assigned)?.name,
    }));
}
export function permitSeat(person: Seat, op: string, entry: unknown) {
  const { kind, category } = z
    .object({ kind: z.string(), category: z.string().optional() })
    .parse(entry);
  let duty = op;
  if (op === "till") {
    requireThat(person.rights.includes("till"), "Sem acesso ao caixa.", 403);
    duty =
      category === "Sangria"
        ? "withdraw"
        : category === "Suprimento"
          ? "deposit"
          : category === "Abertura"
            ? "open"
            : "close";
  } else if (["save", "archive", "status"].includes(op)) {
    duty =
      kind === "stock"
        ? "stockEdit"
        : kind === "finance"
          ? "financeEdit"
          : "records";
  }
  if (!person.rights.includes(duty))
    throw new BusinessError("Seu perfil não permite esta operação.", 403);
}
