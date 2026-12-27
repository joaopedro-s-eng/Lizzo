import type { Statement } from "@/lib/storage";
import { database, bucket, mode } from "@/lib/runtime";
import { z, ZodError } from "zod";
import { requireLogin, inviteDigest, emailField } from "@/lib/auth";
import {
  configSchema,
  canConfigure,
  type Config,
  type Company,
  type Platform,
  type DirectoryCompany,
  type Entry,
  type Session,
  uid,
  standard,
  title,
} from "@/lib/business";
import { scenarios, type AuditEvent, type Review } from "@/lib/homologacao";
import { demoRecords } from "@/lib/demo";
import { BusinessError, requireThat, transact } from "@/lib/operations";

import {
  supportAccess,
  supportInfo,
  supportStatements,
} from "@/lib/company-support";
import { companyConfig, storeConfig } from "@/lib/plans";

const uuid = z.string().uuid();
const response = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const conflict =
  "Os dados mudaram em outra sessão. Atualize antes de tentar novamente.";
class NoCompany extends BusinessError {}
function fail(error: unknown) {
  if (error instanceof NoCompany)
    return response({ error: error.message, code: "NO_COMPANY" }, error.status);
  if (error instanceof BusinessError)
    return response({ error: error.message }, error.status);
  if (error instanceof ZodError)
    return response(
      { error: "Confira os campos obrigatórios e os valores informados." },
      400,
    );
  if (error instanceof Error && /UNIQUE constraint/.test(error.message))
    return response({ error: conflict }, 409);
  console.error(
    "Lizzo service",
    error instanceof Error ? error.name : "failed",
  );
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
  created: number;
  revision: number;
  allowed: string | null;
  expires: number | null;
  subscriber: string | null;
};
type Context = Awaited<ReturnType<typeof requireLogin>>;
// A amostra é um recurso interno sem vínculo com accounts ou access.
const sampleId = "e3fb5b07-27f3-49f2-93e4-5d6c6cb17641";
const studio = (user: Context) => "studio:" + user.key;
function company(row: OrgRecord, user: Context): Company {
  const config = companyConfig(row.config, !!row.subscriber);
  // A marca padrão antiga pode estar salva em empresas anteriores à mudança.
  if (config.brand === "Nexo") config.brand = "Lizzo";
  const demo = row.id === sampleId && row.owner === "demo";
  const founder =
    user.isOwner && !row.subscriber && (demo || row.owner === studio(user));
  const manager = !user.isOwner && row.subscriber === user.key;
  const supportUntil =
    user.isOwner &&
    row.subscriber &&
    row.allowed === supportAccess &&
    row.expires &&
    row.expires > Date.now()
      ? row.expires
      : null;
  requireThat(
    row.allowed !== supportAccess || !!supportUntil,
    "Autorização de suporte indisponível.",
    403,
  );
  if (!founder && !manager && !supportUntil) {
    const allowed: string[] = JSON.parse(row.allowed || "[]");
    config.enabled = config.enabled.filter((m) => allowed.includes(m));
    config.custom = config.custom.filter((m) => config.enabled.includes(m.key));
    config.names = Object.fromEntries(
      Object.entries(config.names).filter(([k]) => config.enabled.includes(k)),
    );
  }
  return { id: row.id, config, founder, manager, supportUntil, demo };
}
async function orgs(user: Context) {
  const { results } = await database()
    .prepare(
      `SELECT c.*,a.allowed,a.expires,sub.account AS subscriber FROM companies c
        LEFT JOIN access a ON c.id=a.company AND a."user"=?
        LEFT JOIN subscriptions sub ON sub.company=c.id
        WHERE (c.owner<>'demo' AND a."user"=? AND
          (a.allowed<>? OR (?=1 AND sub.account IS NOT NULL AND a.expires>?)))
           OR (?=1 AND sub.company IS NULL AND c.demo_for IS NULL AND
               (c.owner=? OR (c.owner='demo' AND c.id=?)))
        ORDER BY c.created`,
    )
    .bind(
      user.key,
      user.key,
      supportAccess,
      Number(user.isOwner),
      Date.now(),
      Number(user.isOwner),
      studio(user),
      sampleId,
    )
    .all<OrgRecord>();
  return results;
}
// Diretório comercial somente para o titular. Não consulta entradas, fotos, equipe ou e-mails.
async function platform(user: Context): Promise<Platform> {
  requireThat(user.isOwner, "Acesso restrito.", 403);
  const authorized = await orgs(user);
  const rows = authorized.filter((row) => row.owner !== "demo");
  const sample = authorized.find(
    (row) => row.id === sampleId && row.owner === "demo",
  );
  const example = sample ? company(sample, user).config : standard();
  const column = (key: "name" | "sector") =>
    mode() === "postgres"
      ? `c.config::jsonb->>'${key}'`
      : `json_extract(c.config,'$.${key}')`;
  const { results } = await database()
    .prepare(
      `SELECT
    c.id,${column("name")} AS name,${column("sector")} AS sector,
    coalesce(s.created,c.created) AS created,
    CASE WHEN a.id IS NULL THEN 'review' ELSE 'client' END AS kind,
    a.name AS contact, a.representation, s.amount, s.state
    FROM companies c
    LEFT JOIN subscriptions s ON s.company=c.id
    LEFT JOIN accounts a ON s.account=a.id AND a.id<>?
    WHERE c.demo_for IS NULL AND c.owner NOT IN ('demo','archived-demo') AND
      (s.company IS NOT NULL OR c.owner='platform' OR c.owner=?)
    ORDER BY CASE WHEN a.id IS NULL THEN 1 ELSE 0 END, coalesce(s.created,c.created) DESC,c.id`,
    )
    .bind(user.key, user.key)
    .all<DirectoryCompany>();
  // Uma amostra sem assinatura não cria empresa no banco durante o login.
  const directory: DirectoryCompany[] = [
    ...results,
    {
      id: sampleId,
      name: example.name,
      sector: example.sector,
      created: sample?.created ?? null,
      kind: "internal",
      contact: null,
      representation: null,
      amount: null,
      state: null,
    },
  ];
  return {
    platform: true,
    user: user.name,
    representation: user.representation,
    subscriptions: results.filter((row) => row.kind === "client").length,
    directory,
    spaces: rows.map((row) => {
      const { config, founder, supportUntil } = company(row, user);
      return {
        id: row.id,
        name: config.name,
        sector: config.sector,
        internal: founder,
        supportUntil,
      };
    }),
  };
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
async function session(
  user: Context,
  requested?: string,
  preferred?: string | null,
): Promise<Session> {
  const choices = await orgs(user);
  requireThat(
    requested || !user.isOwner,
    "Escolha um ambiente explicitamente.",
    403,
  );
  if (!requested && !choices.length)
    throw new NoCompany("Sua conta ainda não tem uma empresa vinculada.", 403);
  const row = requested
    ? choices.find((o) => o.id === requested)
    : (choices.find((o) => o.id === preferred) ?? choices[0]);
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
  const members =
    (active.founder && !active.demo) || active.manager
      ? (
          await database()
            .prepare(
              `SELECT m.id,coalesce(a.name,m.label) AS label,m.allowed,m."user" IS NOT NULL AS active,m.expires
              FROM access m LEFT JOIN accounts a ON a.id=m."user"
              WHERE m.company=? AND m.allowed<>? AND (m."user" IS NULL OR m."user"<>?)`,
            )
            .bind(row.id, supportAccess, user.key)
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
    platformAdmin: user.isOwner,
    representation: user.representation,
    user: user.name,
    account: user.key,
    companies: choices
      .filter((r) => r.id === row.id || (r.owner !== "demo" && !active.demo))
      .map((r) => company(r, user)),
    entries,
    members,
    support: active.manager ? await supportInfo(row.id) : undefined,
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
        manager: org.manager,
        supportUntil: org.supportUntil,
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
    if (!id && user.isOwner) return response(await platform(user));
    return response(
      await session(user, id || undefined, params.get("preferred")),
    );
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
        canConfigure(company(row, user)) ||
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
    if (op === "demo") {
      requireThat(user.isOwner, "Acesso restrito.", 403);
      const demo = (await orgs(user)).find(
        (r) => r.id === sampleId && r.owner === "demo",
      );
      if (!demo) await newCompany(user, sampleId, standard(), true);
      return response(await session(user, sampleId));
    }
    if (op === "create" && data.id === undefined) {
      requireThat(user.isOwner, "Acesso restrito.", 403);
      const next = configSchema.parse(data.config);
      next.logo = "";
      return response(
        await session(user, await newCompany(user, requestId, next)),
      );
    }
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
      config = companyConfig(row.config, !!row.subscriber);
    if (op === "ask")
      throw new BusinessError(
        "Consultas externas estão desativadas na homologação.",
        403,
      );
    if (op === "support-grant" || op === "support-revoke")
      requireThat(
        org.manager,
        "Somente o dono da empresa pode autorizar o suporte.",
        403,
      );
    if (op === "configure")
      requireThat(
        canConfigure(org),
        "Só o proprietário ou o suporte autorizado pode personalizar esta empresa.",
        403,
      );
    if (["review", "create"].includes(op))
      requireThat(org.founder, "Disponível somente nos modelos internos.", 403);
    if (["invite", "revoke", "permissions"].includes(op)) {
      requireThat(
        !org.demo && (org.founder || org.manager),
        "Sem permissão para gerenciar esta equipe.",
        403,
      );
      if (op !== "invite") {
        const target = await database()
          .prepare(
            `SELECT 1 FROM access WHERE company=? AND id=? AND allowed<>? AND ("user" IS NULL OR "user"<>?)`,
          )
          .bind(id, uuid.parse(data.member), supportAccess, user.key)
          .first();
        requireThat(target, "Acesso indisponível.", 403);
      }
    }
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
    // Enquanto o suporte trabalha, a tela do dono pode estar em uma revisão
    // anterior. Encerrar o vínculo não substitui dados nem configurações da loja.
    requireThat(
      op === "support-revoke" || row.revision === data.revision,
      conflict,
      409,
    );
    let invite: string | undefined;
    const statements: Statement[] = [];
    if (op === "support-grant" || op === "support-revoke") {
      requireThat(
        op === "support-revoke" || data.confirm === true,
        "Confirme a autorização temporária.",
      );
      statements.push(...(await supportStatements(id, op === "support-grant")));
    } else if (op === "review") {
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
          .bind(storeConfig(next), id),
      );
      // Remover um módulo de uma loja também retira a permissão de colaboradores
      // e convites pendentes. Reativar não deve restaurar um acesso sem revisão.
      if (
        row.subscriber &&
        config.enabled.some((k) => !next.enabled.includes(k))
      ) {
        const { results } = await database()
          .prepare(
            'SELECT id,allowed FROM access WHERE company=? AND ("user" IS NULL OR "user"<>?) AND allowed<>?',
          )
          .bind(id, row.subscriber, supportAccess)
          .all<{ id: string; allowed: string }>();
        for (const member of results) {
          const previous: string[] = JSON.parse(member.allowed);
          const remaining = previous.filter((key) =>
            next.enabled.includes(key),
          );
          if (remaining.length !== previous.length)
            statements.push(
              database()
                .prepare("UPDATE access SET allowed=? WHERE company=? AND id=?")
                .bind(JSON.stringify(remaining), id, member.id),
            );
        }
      }
    } else if (op === "revoke") {
      statements.push(
        database()
          .prepare("DELETE FROM access WHERE company=? AND id=?")
          .bind(id, uuid.parse(data.member)),
      );
    } else if (op === "invite" || op === "permissions") {
      const allowed = z.array(title).max(70).parse(data.allowed);
      requireThat(
        allowed.every((k) => org.config.enabled.includes(k)),
        "Escolha módulos ativos.",
      );
      if (op === "invite") {
        requireThat(allowed.length > 0, "Escolha ao menos um módulo.");
        requireThat(
          emailField.parse(data.email) !== user.email,
          "Sua conta já tem acesso.",
        );
        // A autorização temporária vencida não deve ocupar o vínculo único.
        statements.push(
          database()
            .prepare(
              "DELETE FROM access WHERE company=? AND allowed=? AND expires<=?",
            )
            .bind(id, supportAccess, Date.now()),
        );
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
    const affectedModule = [
      "save",
      "sell",
      "move",
      "receive",
      "status",
      "archive",
      "settle",
      "void",
    ].includes(op)
      ? (data.entry as { kind: string }).kind
      : null;
    if (org.supportUntil !== null)
      requireThat(
        org.supportUntil > Date.now(),
        "A autorização de suporte expirou.",
        403,
      );
    await commit(user, row, requestId, statements, op, affectedModule);
    return response({ ...(await session(user, id)), invite });
  } catch (e) {
    return fail(e);
  }
}
