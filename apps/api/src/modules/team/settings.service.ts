import type { WriteContext } from "../workspace/write-context";
import { requireThat } from "@lizzo/domain/errors";
import { database } from "@lizzo/api/runtime";
import { z } from "zod";
import { appearanceSchema } from "@lizzo/contracts/companies/config";
import { passwordMaxLength } from "@lizzo/contracts/auth/password-policy";
import { getEntries } from "../companies/companies.repository";
import { verifyOwnPassword, sessionDigest } from "../auth/session.service";
import { readTeam, editTeam, authorize } from "./team.service";

export async function changeLayout({
  user,
  id,
  data,
  statements,
}: WriteContext) {
  requireThat(user.operator, "Entre com um perfil de equipe.", 403);
  const team = await readTeam(id);
  const person = team.people.find(
    (p) => p.id === user.operator?.id && p.active,
  );
  requireThat(person, "Perfil indisponível.", 403);
  person.layout = z
    .enum(["original", "ocean", "violet", "graphite"])
    .parse(data.layout);
  person.appearance = appearanceSchema.optional().parse(data.appearance);
  user.operator.appearance = person.appearance;
  user.operator.layout = person.layout;

  statements.push(
    database()
      .prepare(
        "UPDATE entries SET data=? WHERE company=? AND kind='team-private' AND id='team'",
      )
      .bind(JSON.stringify(team), id),
  );

  return person.layout;
}
export async function changeTeam(
  { org, user, id, op, data, config, statements }: WriteContext,
  request: Request,
) {
  requireThat(
    org.manager,
    "Somente o titular pode gerenciar caixas e perfis.",
    403,
  );
  const team = await readTeam(id);
  if (op === "protect") {
    const password = z.string().max(passwordMaxLength).parse(data.current);
    await verifyOwnPassword(user, password);
    requireThat(
      data.password !== password,
      "Use uma senha de gestão diferente da senha de entrada.",
    );
  }
  const auditTarget = editTeam(
    team,
    op,
    data,
    config,
    await getEntries(id, ["finance", "staff"]),
  );
  statements.push(
    database()
      .prepare(
        "INSERT INTO entries(company,id,kind,data) VALUES (?,'team','team-private',?) ON CONFLICT(company,id) DO UPDATE SET data=excluded.data WHERE entries.kind='team-private'",
      )
      .bind(id, JSON.stringify(team)),
  );
  if (op === "protect")
    statements.push(
      authorize(id, sessionDigest(request)!, "owner", team.owner!.version),
    );

  return auditTarget;
}
