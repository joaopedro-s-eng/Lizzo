import { z } from "zod";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { database, integrationSettings } from "@lizzo/api/runtime";
import { requireLogin } from "../auth/session.service";
import { throttle } from "../auth/credentials";
import { requireThat, BusinessError } from "@lizzo/domain/errors";
import {
  canReply,
  incoming,
  phone,
  signed,
} from "../../infrastructure/whatsapp/webhook";

const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const root = "https://graph.facebook.com/v25.0/";
const numeric = z.string().regex(/^\d{5,30}$/);
const graph = async (path: string, token: string, body?: unknown) => {
  const res = await fetch(root + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  requireThat(
    res.ok,
    "A Meta não confirmou a solicitação. Verifique a conexão e as permissões.",
    502,
  );
  return res.json() as Promise<Record<string, unknown>>;
};
const saveToken = (token: string, key: string) => {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv);
  const content = Buffer.concat([c.update(token, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), content]).toString("base64");
};
function readToken(body: string, key: string) {
  const v = Buffer.from(body, "base64"),
    d = createDecipheriv(
      "aes-256-gcm",
      Buffer.from(key, "hex"),
      v.subarray(0, 12),
    );
  d.setAuthTag(v.subarray(12, 28));
  return Buffer.concat([d.update(v.subarray(28)), d.final()]).toString("utf8");
}
async function handle(req: Request) {
  try {
    const env = integrationSettings(),
      db = database(),
      params = new URL(req.url).searchParams;
    const secret = env.WA_APP_SECRET || "",
      verify = env.WA_VERIFY_TOKEN || "",
      key = env.WA_TOKEN_KEY || "";
    const webhook = !!(secret && verify);
    if (req.method === "GET" && params.has("hub.mode")) {
      requireThat(
        webhook &&
          params.get("hub.mode") === "subscribe" &&
          params.get("hub.verify_token") === verify,
        "Verificação recusada.",
        403,
      );
      return new Response(params.get("hub.challenge"), {
        headers: { "Content-Type": "text/plain", "Cache-Control": "no-store" },
      });
    }
    const external = req.method === "POST" && req.headers.get("x-nexo") !== "1";
    let raw: Uint8Array | undefined;
    if (external) {
      requireThat(
        webhook && Number(req.headers.get("content-length") || 0) <= 2000000,
        "Evento inválido.",
        403,
      );
      raw = new Uint8Array(await req.arrayBuffer());
      requireThat(
        raw.length <= 2000000 &&
          signed(raw, req.headers.get("x-hub-signature-256") || "", secret),
        "Assinatura inválida.",
        403,
      );
    }
    const user = external ? undefined : await requireLogin(req);
    requireThat(
      external || user?.isOwner,
      "Canal exclusivo da administração.",
      403,
    );
    const allowSignup = !!(
      webhook &&
      numeric.safeParse(env.WA_APP_ID).success &&
      numeric.safeParse(env.WA_CONFIG_ID).success &&
      /^[a-f0-9]{64}$/i.test(key)
    );
    const saved = allowSignup
      ? await db
          .prepare(
            "SELECT line,body FROM wa_inbox WHERE id='connection' AND direction='config'",
          )
          .first<{ line: string; body: string }>()
      : null;
    const line = saved?.line || env.WA_PHONE_NUMBER_ID || "";
    if (raw) {
      const events = incoming(JSON.parse(new TextDecoder().decode(raw)), line);
      if (events.length)
        await db.batch(
          events.map((m) =>
            db
              .prepare(
                "INSERT INTO wa_inbox(id,line,contact,created,author,body,direction) VALUES(?,?,?,?,?,?,'in') ON CONFLICT(id) DO NOTHING",
              )
              .bind(m.id, line, m.contact, m.created, m.author, m.body),
          ),
        );
      return reply({ ok: true });
    }
    const ready = !!(
      webhook &&
      numeric.safeParse(line).success &&
      (saved || env.WA_ACCESS_TOKEN)
    );
    if (req.method === "GET") {
      const info = {
        now: Date.now(),
        ready,
        appId: allowSignup ? env.WA_APP_ID : undefined,
        configId: allowSignup ? env.WA_CONFIG_ID : undefined,
      };
      if (!ready) return reply({ ...info, contacts: [], messages: [] });
      const contacts = (
        await db
          .prepare(
            "SELECT contact,author,created,body FROM (SELECT contact,author,created,body,ROW_NUMBER() OVER(PARTITION BY contact ORDER BY created DESC,id DESC) AS pos FROM wa_inbox WHERE line=? AND direction='in') t WHERE pos=1 ORDER BY created DESC LIMIT 250",
          )
          .bind(line)
          .all()
      ).results;
      const contact = params.get("contact");
      const messages = contact
        ? (
            await db
              .prepare(
                "SELECT id,contact,author,created,body,direction FROM wa_inbox WHERE line=? AND contact=? AND direction IN ('in','out') ORDER BY created DESC,id DESC LIMIT 100",
              )
              .bind(line, phone.parse(contact))
              .all()
          ).results.reverse()
        : [];
      return reply({ ...info, contacts, messages });
    }
    requireThat(
      user?.isOwner &&
        [null, "same-origin", "none"].includes(
          req.headers.get("sec-fetch-site"),
        ) &&
        req.headers.get("content-type")?.startsWith("application/json") &&
        Number(req.headers.get("content-length") || 0) < 24000,
      "Origem inválida.",
      403,
    );
    await throttle("wa:" + user.key, 30, 60000);
    const data = (await req.json()) as Record<string, unknown>;
    if (data.action === "connect") {
      requireThat(allowSignup && !ready, "Conexão indisponível.", 409);
      const v = z
        .object({
          code: z.string().min(1).max(4096),
          waba: numeric,
          line: numeric,
        })
        .parse(data);
      const res = await fetch(root + "oauth/access_token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: env.WA_APP_ID!,
          client_secret: secret,
          code: v.code,
        }),
        signal: AbortSignal.timeout(12000),
      });
      requireThat(res.ok, "Código da Meta inválido ou expirado.", 403);
      const token = z
        .string()
        .min(1)
        .parse(((await res.json()) as { access_token: string }).access_token);
      const numbers = await graph(v.waba + "/phone_numbers?fields=id", token);
      requireThat(
        z
          .array(z.object({ id: numeric }))
          .parse(numbers.data)
          .some((x) => x.id === v.line),
        "Número não autorizado.",
        403,
      );
      const sub = await graph(v.waba + "/subscribed_apps", token, {});
      requireThat(sub.success, "Não foi possível assinar os eventos.", 502);
      await db
        .prepare(
          "INSERT INTO wa_inbox(id,line,contact,created,author,body,direction) VALUES('connection',?,?,?,?,?,'config')",
        )
        .bind(v.line, v.waba, Date.now(), user.key, saveToken(token, key))
        .run();
      return reply({ ok: true });
    }
    requireThat(ready, "WhatsApp Business ainda não configurado.", 409);
    const msg = z
      .object({ contact: phone, text: z.string().trim().min(1).max(3500) })
      .parse(data);
    const last = await db
      .prepare(
        "SELECT created FROM wa_inbox WHERE line=? AND contact=? AND direction='in' ORDER BY created DESC LIMIT 1",
      )
      .bind(line, msg.contact)
      .first<{ created: number }>();
    requireThat(
      last && canReply(last.created),
      "Aguarde uma nova mensagem do cliente para responder.",
      409,
    );
    const result = await graph(
      line + "/messages",
      saved ? readToken(saved.body, key) : env.WA_ACCESS_TOKEN!,
      {
        messaging_product: "whatsapp",
        to: msg.contact,
        type: "text",
        text: { body: user.name + " · Atendimento\n" + msg.text },
      },
    );
    const id = z
      .array(z.object({ id: z.string() }))
      .min(1)
      .parse(result.messages)[0].id;
    await db
      .prepare(
        "INSERT INTO wa_inbox(id,line,contact,created,author,body,direction) VALUES(?,?,?,?,?,?,'out') ON CONFLICT(id) DO NOTHING",
      )
      .bind(
        "wa:" + line + ":" + id,
        line,
        msg.contact,
        Date.now(),
        user.name,
        msg.text,
      )
      .run();
    return reply({ ok: true });
  } catch (e) {
    if (e instanceof BusinessError)
      return reply({ error: e.message }, e.status);
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return reply({ error: "Dados inválidos." }, 400);
    return reply(
      {
        error:
          "Falha no canal do WhatsApp. Confira o histórico antes de tentar novamente.",
      },
      500,
    );
  }
}
export const GET = handle;
export const POST = handle;
