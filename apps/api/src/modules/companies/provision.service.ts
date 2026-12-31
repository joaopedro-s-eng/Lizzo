import { database } from "@lizzo/api/runtime";
import type { Config } from "@lizzo/contracts/companies/config";
import { demoRecords } from "../acceptance/demo-records";
import { requireThat } from "@lizzo/domain/errors";
import { type Context, orgs, sampleId, studio } from "./companies.repository";
import { writeRows } from "../workspace/entries.repository";

export async function newCompany(
  user: Context,
  id: string,
  config: Config,
  demo = false,
) {
  requireThat(
    user.isOwner,
    "Criação de empresa restrita à conta fundadora.",
    403,
  );
  const insert = database()
    .prepare(
      "INSERT INTO companies(id,owner,config,revision,created,demo_for) VALUES (?,?,?,0,?,?)",
    )
    .bind(
      id,
      demo ? "demo" : studio(user),
      JSON.stringify(config),
      Date.now(),
      null,
    );
  try {
    await database().batch([
      insert,
      ...writeRows(id, demo ? demoRecords() : []),
    ]);
  } catch (e) {
    if (!(e instanceof Error && /UNIQUE constraint/.test(e.message))) throw e;
    const existing = (await orgs(user)).find((org) =>
      demo
        ? org.id === sampleId && org.owner === "demo"
        : org.id === id && org.owner === studio(user),
    );
    if (!existing) throw e;
    return existing.id;
  }
  return id;
}
