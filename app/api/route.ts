import type { Statement } from "@/lib/storage";
import { database, bucket } from "@/lib/runtime";
import { z, ZodError } from "zod";
import { requireLogin, inviteDigest, emailField } from "@/lib/auth";
import {
  configSchema,
  type Config,
  type Company,
  type Entry,
  type Session,
  uid,
  standard,
  title,
} from "@/lib/business";
import { scenarios, type AuditEvent, type Review } from "@/lib/homologacao";
import { demoRecords } from "@/lib/demo";
import { BusinessError, requireThat, transact } from "@/lib/operations";

const uuid = z.string().uuid();
const response = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const conflict =
  "Os dados mudaram em outra sessão. Atualize antes de tentar novamente.";
function fail(error: unknown) {
  if (error instanceof BusinessError)
    return response({ error: error.message }, error.status);
  if (error instanceof ZodError)
    return response(
      { error: "Confira os campos obrigatórios e os valores informados." },
      400,
    );
  if (error instanceof Error && /UNIQUE constraint/.test(error.message))
    return response({ error: conflict }, 409);
  console.error("Lizzo service", error instanceof Error ? error.name : "failed");
  return response(
    { error: "A operação falhou. Confira a conexão e tente novamente." },
    500,
  );
}
type OrgRecord = {
  id: string;
  config: string;
  owner: string;
  demo_for?: string;
  revision: number;
  allowed: string | null;
};
type Context = Awaited<ReturnType<typeof requireLogin>>;
function company(row: OrgRecord, user: Context): Company {
  const config: Config = JSON.parse(row.config);
  // A marca padrão antiga pode estar salva em empresas anteriores à mudança.
  if (config.brand === "Nexo") config.brand = "Lizzo";
  const founder =
    user.isOwner && (row.owner === user.key || row.owner === "platform");
  if (!founder) {
    const allowed: string[] = JSON.parse(row.allowed || "[]");
    config.enabled = config.enabled.filter((m) => allowed.includes(m));
    config.custom = config.custom.filter((m) => config.enabled.includes(m.key));
    config.names = Object.fromEntries(
      Object.entries(config.names).filter(([k]) => config.enabled.includes(k)),
    );
  }
  return { id: row.id, config, founder, demo: !!row.demo_for };
}
async function orgs(user: Context) {
  const { results } = await database()
    .prepare(
      `SELECT c.*,a.allowed FROM companies c LEFT JOIN access a ON c.id=a.company AND a."user"=? WHERE ((c.owner=? OR c.owner='platform') AND ?=1) OR a."user"=? ORDER BY c.created`,
    )
    .bind(user.key, user.key, Number(user.isOwner), user.key)
    .all<OrgRecord>();
  return results;
}
function writeRows(org: string, rows: Entry[]) {
  const queries = [];
  for (let i = 0; i < rows.length; i += 20) {
    const part = rows.slice(i, i + 20);
    const values = part.map(() => "(?,?,?,?)").join(",");
    queries.push(
      database()
        .prepare(
          "INSERT INTO entries (company,id,kind,data) VALUES " +
            values +
            " ON CONFLICT(company,id) DO UPDATE SET data=excluded.data",
        )
        .bind(...part.flatMap((e) => [org, e.id, e.kind, JSON.stringify(e)])),
    );
  }
  return queries;
}
async function newCompany(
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
      user.key,
      JSON.stringify(config),
      Date.now(),
      demo ? user.key : null,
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
        ? org.demo_for === user.key
        : org.id === id && org.owner === user.key,
    );
    if (!existing) throw e;
    return existing.id;
  }
  return id;
}
async function getEntries(org: string, allowed?: string[]) {
  const kinds = allowed
    ? [...allowed, ...(allowed.includes("stock") ? ["moves"] : [])]
    : [];
  if (allowed && !kinds.length) return [];
  const filter = allowed
    ? " AND kind IN (" + kinds.map(() => "?").join(",") + ")"
    : "";
  const rows = await database()
    .prepare(
      "SELECT data FROM entries WHERE company=?" +
        filter +
        " ORDER BY rowid DESC",
    )
    .bind(org, ...kinds)
    .all<{ data: string }>();
  return rows.results
    .map((r) => JSON.parse(r.data) as Entry)
    .sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
}
async function getOrg(user: Context, org: string) {
  const row = (await orgs(user)).find((r) => r.id === org);
  requireThat(row, "Esta empresa não está disponível para sua conta.", 403);
  return row;
}
function visible(entries: Entry[], c: Config) {
  return entries
    .filter((e) => c.enabled.includes(e.kind === "moves" ? "stock" : e.kind))
    .map((e) => {
      if (!c.enabled.includes("commission")) {
        delete e.bonus;
        delete e.rate;
      }
      if (!c.enabled.includes("expiry")) {
        delete e.expiry;
        delete e.lot;
      }
      if (!c.enabled.includes("staff")) delete e.employee;
      if (!c.enabled.includes("clients")) delete e.customer;
      if (!c.enabled.includes("suppliers")) delete e.supplier;
      return e;
    });
}
async function session(user: Context, requested?: string): Promise<Session> {
  let choices = await orgs(user);
  if (!choices.length && !requested) {
    requireThat(
      user.isOwner,
      "Acesso não autorizado. Entre com a conta titular ou aceite um convite válido.",
      403,
    );
    await newCompany(user, uid(), standard(), true);
    choices = await orgs(user);
  }
  const row = requested ? choices.find((o) => o.id === requested) : choices[0];
  requireThat(
    row,
    "Empresa indisponível. Volte para a lista de empresas.",
    403,
  );
  const active = company(row, user);
  const entries = visible(
    await getEntries(row.id, active.config.enabled),
    active.config,
  );
  const members = active.founder
    ? (
        await database()
          .prepare(
            `SELECT id,label,allowed,"user" IS NOT NULL AS active,expires FROM access WHERE company=?`,
          )
          .bind(row.id)
          .all<{
            id: string;
            label: string;
            allowed: string;
            active: number;
            expires: number;
          }>()
      ).results.map((m) => ({
        ...m,
        allowed: JSON.parse(m.allowed),
        active: !!m.active,
      }))
    : [];
  const evidence = active.founder
    ? {
        reviews: (
          await database()
            .prepare(
              `SELECT check_id AS "checkId",result,note,updated FROM acceptance WHERE company=?`,
            )
            .bind(row.id)
            .all<Review>()
        ).results,
        events: (
          await database()
            .prepare(
              "SELECT revision, action, module, created, CASE WHEN author=? THEN 'Fundador' ELSE 'Colaborador' END AS role FROM operations WHERE company=? ORDER BY revision DESC LIMIT 15",
            )
            .bind(user.key, row.id)
            .all<AuditEvent>()
        ).results,
      }
    : undefined;
  return {
    evidence,
    org: active,
    user: user.name,
    account: user.key,
    companies: choices.map((r) => company(r, user)),
    entries,
    members,
    revision: row.revision,
    hasAI: false,
  };
}
export async function GET(request: Request) {
  try {
    const user = await requireLogin(request);
    const params = new URL(request.url).searchParams,
      id = params.get("id");
    if (params.has("access")) {
      const row = await getOrg(user, uuid.parse(id));
      const org = company(row, user);
      return response({
        founder: org.founder,
        enabled: org.config.enabled,
        account: user.key,
      });
    }
    if (params.has("image")) {
      const row = await getOrg(user, uuid.parse(id));
      const image = uuid.parse(params.get("image"));
      const c = company(row, user).config;
      requireThat(
        c.logo === image || c.enabled.includes("stock"),
        "Imagem indisponível.",
        403,
      );
      const file = await bucket().get(row.id + "/" + image);
      requireThat(file, "Arquivo não encontrado.", 404);
      return new Response(file.body, {
        headers: {
          "Cache-Control": "private, no-store",
          "Content-Type": file.httpMetadata?.contentType || "image/webp",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    return response(await session(user, id || undefined));
  } catch (e) {
    return fail(e);
  }
}
async function commit(
  user: Context,
  row: OrgRecord,
  requestId: string,
  statements: Statement[],
  action: string,
  module: string | null,
) {
  // A unique revision serializes competing writers. The database rolls the whole batch back on conflict.
  await database().batch([
    database()
      .prepare(
        "INSERT INTO operations (company,revision,request,author,created,action,module) VALUES (?,?,?,?,?,?,?)",
      )
      .bind(
        row.id,
        row.revision + 1,
        requestId,
        user.key,
        Date.now(),
        action,
        module,
      ),
    ...statements,
    database()
      .prepare("UPDATE companies SET revision=revision+1 WHERE id=?")
      .bind(row.id),
  ]);
}
export async function POST(request: Request) {
  try {
    const user = await requireLogin(request);
    requireThat(
      request.headers.get("x-nexo") === "1" &&
        ["same-origin", "none", null].includes(
          request.headers.get("sec-fetch-site"),
        ),
      "Origem inválida.",
      403,
    );
    const type = request.headers.get("Content-Type") || "";
    if (["image/jpeg", "image/webp", "image/png"].includes(type)) {
      const id = uuid.parse(new URL(request.url).searchParams.get("id")),
        row = await getOrg(user, id);
      requireThat(
        company(row, user).founder ||
          company(row, user).config.enabled.includes("stock"),
        "Sem permissão.",
        403,
      );
      requireThat(
        Number(request.headers.get("content-length") || 0) <= 4000000,
        "A imagem deve ter até 4 MB.",
      );
      const file = await request.arrayBuffer(),
        image = uid();
      requireThat(
        file.byteLength > 0 && file.byteLength <= 4000000,
        "A imagem deve ter até 4 MB.",
      );
      await bucket().put(id + "/" + image, file, {
        httpMetadata: { contentType: type },
      });
      return response({ image });
    }
    const data = (await request.json()) as Record<string, unknown>;
    const op = title.parse(data.op),
      requestId = uuid.parse(data.request);
    if (op === "claim") {
      const token = uuid.parse(data.token);
      const item = await database()
        .prepare(
          `SELECT company,id FROM access WHERE token=? AND email=? AND "user" IS NULL AND expires>?`,
        )
        .bind(inviteDigest(token), user.email, Date.now())
        .first<{ company: string; id: string }>();
      requireThat(item, "Convite expirado, inválido ou já utilizado.");
      requireThat(
        !(await orgs(user)).some((o) => o.id === item.company),
        "Você já tem acesso a esta empresa.",
      );
      const claim = await database()
        .prepare(
          `UPDATE access SET "user"=?,token=NULL WHERE id=? AND token=? AND "user" IS NULL AND expires>?`,
        )
        .bind(user.key, item.id, inviteDigest(token), Date.now())
        .run();
      requireThat(
        claim.meta.changes,
        "O convite não está mais disponível.",
        409,
      );
      return response(await session(user, item.company));
    }
    const id = uuid.parse(data.id);
    const row = await getOrg(user, id),
      org = company(row, user),
      config: Config = JSON.parse(row.config);
    if (op === "ask")
      throw new BusinessError(
        "Consultas externas estão desativadas na homologação.",
        403,
      );
    if (
      [
        "review",
        "create",
        "configure",
        "invite",
        "revoke",
        "permissions",
      ].includes(op)
    )
      requireThat(
        org.founder,
        "Somente os fundadores podem fazer essa alteração.",
        403,
      );
    if (op === "create") {
      const next = configSchema.parse(data.config);
      next.logo = "";
      const created = await newCompany(user, requestId, next);
      return response(await session(user, created));
    }
    const repeat = await database()
      .prepare(
        "SELECT revision FROM operations WHERE company=? AND request=? AND author=?",
      )
      .bind(id, requestId, user.key)
      .first();
    if (repeat) return response(await session(user, id));
    requireThat(row.revision === data.revision, conflict, 409);
    let invite: string | undefined;
    const statements: Statement[] = [];
    if (op === "review") {
      const check = z
        .object({
          checkId: title,
          result: z.enum(["pendente", "aprovado", "falhou"]),
          note: z.string().trim().max(320),
        })
        .parse(data.check);
      requireThat(
        scenarios.some((s) => s.id === check.checkId),
        "Cenário inválido.",
      );
      requireThat(
        check.result !== "falhou" || check.note,
        "Descreva o que falhou.",
      );
      statements.push(
        database()
          .prepare(
            "INSERT INTO acceptance(company,check_id,result,note,updated) VALUES(?,?,?,?,?) ON CONFLICT(company,check_id) DO UPDATE SET result=excluded.result,note=excluded.note,updated=excluded.updated",
          )
          .bind(id, check.checkId, check.result, check.note, Date.now()),
      );
    } else if (op === "configure") {
      const next = configSchema.parse(data.config);
      requireThat(
        !config.custom.some((m) => !next.custom.some((n) => n.key === m.key)),
        "Desative o módulo para preservar seu histórico.",
      );
      statements.push(
        database()
          .prepare("UPDATE companies SET config=? WHERE id=?")
          .bind(JSON.stringify(next), id),
      );
    } else if (op === "revoke") {
      statements.push(
        database()
          .prepare("DELETE FROM access WHERE company=? AND id=?")
          .bind(id, uuid.parse(data.member)),
      );
    } else if (op === "invite" || op === "permissions") {
      const allowed = z.array(title).max(70).parse(data.allowed);
      requireThat(
        allowed.every((k) => config.enabled.includes(k)),
        "Escolha módulos ativos.",
      );
      if (op === "invite") {
        invite = uid();
        statements.push(
          database()
            .prepare(
              "INSERT INTO access (id,company,label,allowed,token,expires,email) VALUES (?,?,?,?,?,?,?)",
            )
            .bind(
              uid(),
              id,
              title.parse(data.name),
              JSON.stringify(allowed),
              inviteDigest(invite),
              Date.now() + 86400000,
              emailField.parse(data.email),
            ),
        );
      } else
        statements.push(
          database()
            .prepare("UPDATE access SET allowed=? WHERE company=? AND id=?")
            .bind(JSON.stringify(allowed), id, uuid.parse(data.member)),
        );
    } else {
      const records = await getEntries(id);
      statements.push(
        ...writeRows(
          id,
          transact(records, config, op, data.entry, org.config.enabled),
        ),
      );
    }
    const module = [
      "save",
      "sell",
      "move",
      "status",
      "archive",
      "settle",
      "void",
    ].includes(op)
      ? (data.entry as { kind: string }).kind
      : null;
    await commit(user, row, requestId, statements, op, module);
    return response({ ...(await session(user, id)), invite });
  } catch (e) {
    return fail(e);
  }
}
