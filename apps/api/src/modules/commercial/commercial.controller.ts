import { emailField } from "@lizzo/contracts/auth/email";
import { database as db, clientAddress } from "@lizzo/api/runtime";
import { z } from "zod";
import { requireLogin } from "../auth/session.service";
import { throttle } from "../auth/credentials";
import { requireThat, BusinessError } from "@lizzo/domain/errors";
import { uid } from "@lizzo/domain/records/identity";
import { standard } from "@lizzo/domain/companies/modules";
import { title } from "@lizzo/contracts/companies/config";
import { storeConfig, initialModules } from "@lizzo/domain/companies/plans";
import { leadStates, priceCents } from "@lizzo/contracts/commercial/leads";

const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
function fail(e: unknown) {
  if (e instanceof BusinessError) return reply({ error: e.message }, e.status);
  if (e instanceof z.ZodError || e instanceof SyntaxError)
    return reply({ error: "Confira os campos e tente novamente." }, 400);
  return reply(
    { error: "Não foi possível concluir a solicitação. Tente novamente." },
    500,
  );
}
const subscription = (id: string) =>
  db()
    .prepare("SELECT company, amount, state FROM subscriptions WHERE account=?")
    .bind(id)
    .first<{ company: string; amount: number; state: string }>();
export async function GET(r: Request) {
  try {
    const user = await requireLogin(r);
    if (new URL(r.url).searchParams.get("view") === "leads") {
      requireThat(user.isOwner, "Acesso restrito.", 403);
      return reply({
        leads: (
          await db()
            .prepare("SELECT * FROM leads ORDER BY created DESC LIMIT 100")
            .all()
        ).results,
      });
    }
    return reply({
      admin: user.isOwner,
      subscription: user.isOwner ? null : await subscription(user.key),
      email: user.email,
    });
  } catch (e) {
    return fail(e);
  }
}
const leadInput = z.object({
  id: z.string().uuid(),
  name: title,
  email: emailField,
  business: title,
  sector: title,
  phone: z.string().trim().max(32).default(""),
  details: z.string().trim().min(8).max(1500),
});
export async function POST(r: Request) {
  try {
    requireThat(
      r.headers.get("x-nexo") === "1" &&
        ["same-origin", "none", null].includes(r.headers.get("sec-fetch-site")),
      "Solicitação não permitida.",
      403,
    );
    requireThat(
      r.headers.get("content-type")?.startsWith("application/json") &&
        Number(r.headers.get("content-length") || 0) < 12000,
      "Solicitação inválida.",
    );
    const data = (await r.json()) as Record<string, unknown>;
    if (data.action === "lead") {
      await throttle("form:" + clientAddress(r), 15);
      const lead = leadInput.parse(data);
      await db()
        .prepare(
          "INSERT INTO leads(id,name,email,business,sector,phone,details,state,created) VALUES(?,?,?,?,?,?,?,'Nova',?) ON CONFLICT(id) DO NOTHING",
        )
        .bind(
          lead.id,
          lead.name,
          lead.email,
          lead.business,
          lead.sector,
          lead.phone,
          lead.details,
          Date.now(),
        )
        .run();
      return reply({ saved: true });
    }
    const user = await requireLogin(r);
    if (data.action === "lead-state") {
      requireThat(user.isOwner, "Acesso restrito.", 403);
      const result = await db()
        .prepare("UPDATE leads SET state=? WHERE id=?")
        .bind(
          z.enum(leadStates).parse(data.state),
          z.string().uuid().parse(data.id),
        )
        .run();
      requireThat(result.meta.changes, "Solicitação inexistente.", 404);
      return reply({ saved: true });
    }
    requireThat(
      data.action === "simulate" && data.confirmSimulation === true,
      "Confirme que esta é uma simulação.",
    );
    requireThat(
      !user.isOwner,
      "Use uma conta de cliente para simular a contratação.",
      403,
    );
    const previous = await subscription(user.key);
    if (previous) return reply(previous);
    const org = uid(),
      name = title.parse(data.business),
      sector = title.parse(data.sector);
    const config = {
      ...standard("Personalizado", name),
      sector,
      enabled: initialModules(sector),
    };
    const owner = "platform";
    const batch = [
      db()
        .prepare(
          "INSERT INTO companies (id,owner,config,revision,created) VALUES(?,?,?,0,?)",
        )
        .bind(org, owner, storeConfig(config), Date.now()),
      db()
        .prepare(
          "INSERT INTO subscriptions(account,company,amount,state,created) VALUES (?,?,?,'simulada',?)",
        )
        .bind(user.key, org, priceCents, Date.now()),
    ];
    batch.push(
      db()
        .prepare(
          `INSERT INTO access(id,"user",company,label,email,allowed,expires) VALUES(?,?,?,?,?,?,?)`,
        )
        .bind(
          uid(),
          user.key,
          org,
          user.name,
          user.email,
          JSON.stringify(config.enabled),
          Date.now(),
        ),
    );
    try {
      await db().batch(batch);
    } catch (e) {
      const current = await subscription(user.key);
      if (current) return reply(current);
      throw e;
    }
    return reply({ company: org, amount: priceCents, state: "simulada" });
  } catch (e) {
    return fail(e);
  }
}
