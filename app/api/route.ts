import { planTransfer } from "@/lib/transfer";
import { incompatibleUnitChange } from "@/lib/units";
import { passwordMaxLength } from "@/lib/password-policy.mjs";
import type { Statement } from "@/lib/storage";
import { paymentGate, bankAccounts } from "@/lib/pos-payments";
import { database, bucket, mode, integrationSettings } from "@/lib/runtime";
import { z, ZodError } from "zod";
import {
  requireLogin,
  throttle,
  inviteDigest,
  emailField,
  sessionDigest,
  verifyOwnPassword,
} from "@/lib/auth";
import {
  authorize,
  editTeam,
  permitSeat,
  readTeam,
  publicSeat,
  registersFor,
} from "@/lib/team";
import {
  appearanceSchema,
  uid as actionId,
  type StaffLog,
} from "@/lib/business";
import {
  configSchema,
  formatMoney,
  canDiscount,
  canManageCatalog,
  hasFeature,
  supportCan,
  currentTill,
  canConfigure,
  type Config,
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

import {
  type Context,
  type OrgRecord,
  company,
  orgs,
  getOrg,
  getEntries,
  sampleId,
  studio,
} from "@/lib/companies";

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
// Diretório comercial restrito aos fundadores. Não consulta entradas, fotos, equipe ou e-mails.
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
function visible(entries: Entry[], c: Config) {
  return entries
    .filter((e) =>
      c.enabled.includes(
        e.kind === "moves" ? "stock" : e.kind === "till" ? "finance" : e.kind,
      ),
    )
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
      if (!c.enabled.includes("clients")) {
        delete e.customer;
        delete e.buyer;
      }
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
  const team = await readTeam(row.id);
  const registers = registersFor(
    team,
    user.operator,
    active.manager || active.founder || !!active.supportUntil,
  );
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
  const banks = bankAccounts(integrationSettings(), row.id);
  return {
    pixOptions: active.manager
      ? [...banks].map(([id, b]) => ({ id, name: b.name }))
      : undefined,
    pixMode:
      mode() === "local-only"
        ? "test"
        : row.subscriber && banks.has(active.config.pixAccount ?? "")
          ? "bank"
          : "off",
    evidence,
    operator: user.operator,
    seats:
      active.manager && team.owner ? team.people.map(publicSeat) : undefined,
    registers:
      active.config.enabled.includes("finance") ||
      active.config.enabled.includes("sales")
        ? registers
        : [],
    log: active.manager
      ? (
          await database()
            .prepare(
              "SELECT data FROM entries WHERE company=? AND kind='staff-log' ORDER BY rowid DESC LIMIT 150",
            )
            .bind(row.id)
            .all<{ data: string }>()
        ).results.map((r) => JSON.parse(r.data) as StaffLog)
      : undefined,
    org: active,
    platformAdmin: user.isOwner,
    representation: user.representation,
    user: user.name,
    account: user.key,
    companies: choices
      .filter((r) => r.id === row.id || (r.owner !== "demo" && !active.demo))
      .map((r) => company(r, user)),
    entries: entries.filter(
      (e) =>
        e.kind !== "till" ||
        ((!user.operator || user.operator.rights.includes("till")) &&
          registers.some((r) => r.id === (e.registerId || "main"))),
    ),
    members,
    support: active.manager ? await supportInfo(row.id) : undefined,
    revision: row.revision,
    hasAI: false,
  };
}
export async function GET(request: Request) {
  try {
    const user = await requireLogin(request, true);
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
        operator: user.operator?.id,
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
      const privatePhoto = await database()
        .prepare(
          "SELECT id FROM entries WHERE company=? AND id=? AND kind='chat'",
        )
        .bind(row.id, image)
        .first();
      requireThat(!privatePhoto, "Imagem indisponível.", 403);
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
    const user = await requireLogin(request, true);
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
        supportCan(company(row, user), "uploads"),
        "Envio de imagens não autorizado pelo cliente.",
        403,
      );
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
    requireThat(
      data.operatorId === user.operator?.id,
      "O perfil mudou. Atualize a tela.",
      409,
    );
    if (user.operator && op !== "layout")
      permitSeat(user.operator, op, data.entry);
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
    if (data.pixAction) {
      requireThat(op === "sell" || op === "settle", "Ação Pix inválida.");
      await throttle("pix:" + user.key, 48, 60000);
    }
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
    if (op === "import-catalog")
      requireThat(
        org.manager,
        "Somente o titular pode importar cadastros.",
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
    if (repeat) {
      requireThat(
        !data.pixAction,
        "Operação já registrada. Confira o histórico da venda.",
        409,
      );
      return response(await session(user, id));
    }
    // Só uma cobrança já iniciada pode sobreviver à revisão de outro caixa.
    // paymentGate ainda confere a empresa, operador, itens, valor, forma e conta vinculados.
    const hasPixOrder =
      (op === "sell" || op === "settle") &&
      !!(await database()
        .prepare(
          "SELECT id FROM entries WHERE company=? AND id=? AND kind='pix-order'",
        )
        .bind(id, "pix:" + requestId)
        .first());
    // Enquanto o suporte trabalha, a tela do dono pode estar em uma revisão
    // anterior. Encerrar o vínculo não substitui dados nem configurações da loja.
    requireThat(
      op === "support-revoke" ||
        row.revision === data.revision ||
        (hasPixOrder && data.pixAction !== "generate"),
      conflict,
      409,
    );
    let invite: string | undefined;
    const statements: Statement[] = [];
    let auditTarget = "",
      auditRegister = "";
    if (op === "layout") {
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
      auditTarget = person.layout;
      statements.push(
        database()
          .prepare(
            "UPDATE entries SET data=? WHERE company=? AND kind='team-private' AND id='team'",
          )
          .bind(JSON.stringify(team), id),
      );
    } else if (["protect", "seat", "register"].includes(op)) {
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
      auditTarget = editTeam(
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
    } else if (op === "support-grant" || op === "support-revoke") {
      requireThat(
        op === "support-revoke" || data.confirm === true,
        "Confirme a autorização temporária.",
      );
      const authorization = await supportStatements(
        id,
        op === "support-grant",
        op === "support-grant"
          ? z
              .number()
              .int()
              .positive()
              .max(2147483647)
              .optional()
              .parse(data.founderSlot)
          : undefined,
      );
      auditTarget = authorization.target;
      statements.push(...authorization.statements);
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
      const unitsChanged =
        JSON.stringify(next.units ?? []) !== JSON.stringify(config.units ?? []);
      if (unitsChanged)
        requireThat(
          canManageCatalog(org, "stock"),
          "Sem autorização para alterar unidades.",
          403,
        );
      if (
        JSON.stringify(next.promotions ?? []) !==
        JSON.stringify(config.promotions ?? [])
      )
        requireThat(
          canManageCatalog(org, "sales"),
          "Sem autorização para alterar promoções.",
          403,
        );
      const newTargets =
        next.promotions?.filter(
          (p) =>
            p.product &&
            !config.promotions?.some(
              (old) => old.id === p.id && old.product === p.product,
            ),
        ) ?? [];
      if (unitsChanged || newTargets.length) {
        const products = (await getEntries(id, ["stock"])).filter(
          (e) => e.kind === "stock",
        );
        requireThat(
          !incompatibleUnitChange(config.units, next.units, products),
          "Unidade em uso. Preserve a sigla e o fracionamento dos produtos cadastrados.",
          409,
        );
        requireThat(
          newTargets.every((p) =>
            products.some(
              (e) => e.id === p.product && e.status !== "Arquivado",
            ),
          ),
          "Escolha um produto ativo desta empresa.",
          409,
        );
      }
      if (next.pixAccount !== config.pixAccount) {
        requireThat(
          org.manager,
          "Somente o titular pode alterar o banco de recebimento.",
          403,
        );
        requireThat(
          !next.pixAccount ||
            bankAccounts(integrationSettings(), id).has(next.pixAccount),
          "Conta Pix não configurada para esta empresa.",
        );
      }
      if (!org.manager)
        requireThat(
          JSON.stringify(next.supportBlocked ?? []) ===
            JSON.stringify(config.supportBlocked ?? []),
          "Somente o titular pode definir as permissões de suporte.",
          403,
        );
      if (
        ["sales", "finance", "clients"].some(
          (k) => config.enabled.includes(k) && !next.enabled.includes(k),
        )
      ) {
        const ledger = await getEntries(id, ["sales"]);
        requireThat(
          !ledger.some((e) => e.credit && e.status === "Pendente"),
          "Há fiados em aberto. Quite ou estorne as vendas antes de desativar Vendas, Clientes ou Financeiro.",
          409,
        );
      }
      if (
        config.enabled.includes("finance") &&
        hasFeature(config, "till") &&
        (!next.enabled.includes("finance") || !hasFeature(next, "till"))
      ) {
        const ledger = await getEntries(id, ["finance"]);
        requireThat(
          !(await readTeam(id)).registers.some(
            (r) => currentTill(ledger, r.id).open,
          ),
          "Feche o caixa antes de desativá-lo.",
          409,
        );
      }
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
    } else if (op === "import-catalog") {
      requireThat(data.confirm === true, "Confirme a empresa de destino.");
      const records = await getEntries(id, ["stock", "clients", "suppliers"]);
      const { added, changed } = planTransfer(data.packet, records, config, {
        name: user.name,
        id: user.key,
      });
      if (!changed.length) return response(await session(user, id));
      auditTarget = `${added.produtos} produtos · ${added.clientes} clientes · ${added.fornecedores} fornecedores`;
      statements.push(...writeRows(id, changed));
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
      const team = await readTeam(id);
      if (
        op === "archive" &&
        team.people.some(
          (p) =>
            p.active &&
            p.employee &&
            p.employee === (data.entry as { id?: string })?.id,
        )
      )
        throw new BusinessError(
          "Desative ou desvincule o acesso antes de arquivar esta pessoa.",
          409,
        );
      const assigned = registersFor(
        team,
        user.operator,
        org.manager || org.founder || !!org.supportUntil,
      );
      if (op === "status" && user.operator) {
        const target = records.find(
          (e) =>
            e.kind === "finance" && e.id === (data.entry as { id?: string }).id,
        );
        if (target?.sale)
          requireThat(
            user.operator.modules.includes("sales") &&
              user.operator.rights.includes(
                target.status === "Pago" ? "void" : "settle",
              ),
            "Sem permissão para alterar o pagamento da venda.",
            403,
          );
      }
      const register = assigned.find(
        (r) =>
          r.id ===
          (data.registerId ??
            (assigned.length === 1 ? assigned[0].id : undefined)),
      );
      if ((data.entry as { adjustment?: unknown })?.adjustment !== undefined)
        requireThat(
          op === "sell" && canDiscount(org, user.operator),
          "Seu perfil não pode conceder descontos.",
          403,
        );
      if (op === "sell" && data.checkout === true)
        requireThat(
          hasFeature(config, "checkout"),
          "Frente de caixa desativada.",
          403,
        );
      if (
        op === "till" ||
        (op === "sell" &&
          config.enabled.includes("finance") &&
          hasFeature(config, "till"))
      ) {
        requireThat(register, "Escolha um caixa atribuído ao seu perfil.", 403);
        if (
          (team.registers.length > 1 || data.checkout === true) &&
          op === "sell"
        )
          requireThat(
            currentTill(records, register.id).open,
            "Abra o caixa selecionado antes de vender.",
            409,
          );
      }
      if (
        team.registers.length > 1 &&
        config.enabled.includes("finance") &&
        hasFeature(config, "till") &&
        !register &&
        ["void", "status", "settle"].includes(op)
      ) {
        const origin = records.find(
          (e) => e.id === (data.entry as { id?: string })?.id,
        );
        if (
          origin &&
          (origin.kind === "sales" || origin.sale) &&
          (origin.method === "Dinheiro" ||
            (origin.credit &&
              ((op === "settle" &&
                (data.entry as { method?: string }).method === "Dinheiro") ||
                (op === "void" &&
                  records.some(
                    (e) =>
                      e.kind === "finance" &&
                      e.sale === origin.id &&
                      e.status === "Pago" &&
                      e.method === "Dinheiro",
                  )))))
        )
          requireThat(false, "Escolha um caixa autorizado.", 403);
      }
      const updated = transact(
        records,
        config,
        op,
        data.entry,
        org.config.enabled,
        user.name,
        register,
        user.operator?.id ?? user.key,
      );
      const cash = updated.find((e) => e.kind === "till");
      if (cash)
        requireThat(
          register && (!user.operator || user.operator.rights.includes("till")),
          "Caixa não autorizado.",
          403,
        );
      const primary =
        updated.find((e) => e.kind === (data.entry as { kind: string }).kind) ??
        updated[0];
      if (op === "sell") primary.checkoutRequest = requestId;
      auditTarget = cash
        ? [
            cash.category,
            cash.name !== cash.category ? cash.name : "",
            cash.amount !== undefined
              ? (cash.amount / 100).toLocaleString("pt-BR", {
                  style: "currency",
                  currency: "BRL",
                })
              : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : primary?.name || "";
      if (op === "sell" && primary.discount)
        auditTarget +=
          " · Desconto " +
          formatMoney(primary.discount.amount) +
          " · " +
          primary.discount.label;
      if (cash || op === "sell") auditRegister = register?.name ?? "";
      if (org.supportUntil) {
        const scopes = updated.map((e) =>
          e.kind === "moves"
            ? "stock"
            : e.kind.startsWith("mod-")
              ? "custom"
              : e.kind,
        );
        if (op === "void") scopes.push("void");
        requireThat(
          scopes.every((scope) => supportCan(org, scope)),
          "O cliente não autorizou esta operação de suporte ou um de seus lançamentos vinculados.",
          403,
        );
      }
      if (!row.subscriber && mode() !== "local-only") delete config.pixAccount;
      const payment = await paymentGate({
        hasPixOrder,
        db: database(),
        env: integrationSettings(),
        local: mode() === "local-only",
        company: id,
        config,
        op,
        data,
        request: requestId,
        user: user.operator?.id ?? user.key,
        actor: user.name,
        register: register?.id,
        rows: records,
        updated,
        statements,
      });
      if (payment) return response(payment);
      statements.push(...writeRows(id, updated));
    }
    const affectedModule = [
      "variants",
      "receive",
      "till",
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
    if (org.supportUntil !== null)
      requireThat(
        org.supportUntil > Date.now(),
        "A autorização de suporte expirou.",
        403,
      );
    if (row.subscriber) {
      const event: StaffLog = {
        id: requestId,
        at: Date.now(),
        by: user.name,
        operatorId: user.operator?.id ?? user.key,
        code:
          user.operator?.code ??
          (org.manager ? "titular" : user.isOwner ? "suporte" : "convidado"),
        action: op,
        target: auditTarget || affectedModule || "",
        register: auditRegister,
      };
      statements.push(
        database()
          .prepare(
            "INSERT INTO entries(company,id,kind,data) VALUES (?,?,'staff-log',?)",
          )
          .bind(id, actionId(), JSON.stringify(event)),
      );
    }
    await commit(user, row, requestId, statements, op, affectedModule);
    return response({ ...(await session(user, id)), invite });
  } catch (e) {
    return fail(e);
  }
}
