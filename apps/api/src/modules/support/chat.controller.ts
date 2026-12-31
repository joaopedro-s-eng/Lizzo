import { z } from "zod";
import { requireLogin } from "../auth/session.service";
import { throttle } from "../auth/credentials";
import { database, bucket } from "@lizzo/api/runtime";
import { uid } from "@lizzo/domain/records/identity";
import { BusinessError, requireThat } from "@lizzo/domain/errors";

const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handle(request: Request) {
  try {
    const user = await requireLogin(request);
    const params = new URL(request.url).searchParams;
    const db = database();
    if (user.isOwner && request.method === "GET" && !params.has("id")) {
      const { results } = await db
        .prepare(
          "SELECT e.company,e.data FROM entries e JOIN subscriptions s ON s.company=e.company WHERE e.kind='chat' AND e.rowid=(SELECT MAX(m.rowid) FROM entries m WHERE m.company=e.company AND m.kind='chat')",
        )
        .all<{ company: string; data: string }>();
      return reply(
        results.map((r) => {
          const m = JSON.parse(r.data);
          return {
            company: r.company,
            created: m.closure?.closedAt ?? m.created,
            staff: m.closure ? true : m.staff,
            closed: !!m.closure,
            preview: m.closure
              ? "Encerrado" +
                (m.closure.rating
                  ? " · " + m.closure.rating + "/5"
                  : " · Aguardando avaliação")
              : m.text?.slice(0, 100) ||
                (m.media === "audio"
                  ? "Áudio"
                  : m.media === "video"
                    ? "Gravação da tela"
                    : m.photo
                      ? "Foto"
                      : ""),
          };
        }),
      );
    }
    const id = z.string().uuid().parse(params.get("id"));
    const sub = await db
      .prepare("SELECT account FROM subscriptions WHERE company=?")
      .bind(id)
      .first<{ account: string }>();
    requireThat(
      sub && (user.isOwner || user.key === sub.account),
      "Atendimento indisponível.",
      403,
    );
    if (request.method === "POST") {
      requireThat(
        request.headers.get("x-nexo") === "1" &&
          [null, "same-origin", "none"].includes(
            request.headers.get("sec-fetch-site"),
          ),
        "Origem inválida.",
        403,
      );
      requireThat(
        Number(request.headers.get("content-length") || 0) < 4100000,
        "Envie até 4 MB.",
      );
      await throttle("chat:" + user.key, 30, 60000);
      const form = await request.formData();
      if (form.has("action")) {
        const action = z.enum(["close", "rate"]).parse(form.get("action"));
        const messageId = z.string().uuid().parse(form.get("messageId"));
        const closing = action === "close";
        requireThat(
          closing ? user.isOwner : !user.isOwner && user.key === sub.account,
          closing
            ? "Somente o suporte pode finalizar o atendimento."
            : "Somente o titular da empresa pode avaliar.",
          403,
        );
        const row = await db
          .prepare(
            "SELECT data FROM entries WHERE company=? AND kind='chat' AND id=?",
          )
          .bind(id, messageId)
          .first<{ data: string }>();
        requireThat(row, "Mensagem não encontrada.", 404);
        const message = JSON.parse(row.data);
        if (closing) {
          requireThat(
            !message.closure,
            "Este atendimento já foi finalizado.",
            409,
          );
          message.closure = { closedAt: Date.now(), closedBy: user.name };
        } else {
          requireThat(
            message.closure && !message.closure.rating,
            "Avaliação indisponível ou já registrada.",
            409,
          );
          const score = form.get("rating");
          requireThat(
            typeof score === "string" && /^[1-5]$/.test(score),
            "Escolha uma nota de 1 a 5.",
          );
          message.closure.rating = Number(score);
          message.closure.ratedAt = Date.now();
        }
        // A última mensagem delimita cada atendimento. A comparação evita
        // substituir uma avaliação concorrente ou fechar uma conversa desatualizada.
        const write = db.prepare(
          "UPDATE entries SET data=? WHERE company=? AND kind='chat' AND id=? AND data=?" +
            (closing
              ? " AND rowid=(SELECT MAX(rowid) FROM entries WHERE company=? AND kind='chat')"
              : ""),
        );
        const result = await write
          .bind(
            JSON.stringify(message),
            id,
            messageId,
            row.data,
            ...(closing ? [id] : []),
          )
          .run();
        requireThat(
          result.meta.changes === 1,
          "A conversa mudou. Confira as mensagens e tente novamente.",
          409,
        );
        return reply(message);
      }
      if (form.has("phone")) {
        requireThat(
          user.isOwner,
          "Apenas a administração pode configurar o canal.",
          403,
        );
        const phone = z
          .string()
          .regex(/^(?:[1-9]\d{9,14})?$/)
          .parse(form.get("phone"));
        const customerPhone = z
          .string()
          .regex(/^(?:[1-9]\d{9,14})?$/)
          .parse(form.get("customerPhone") ?? "");
        await db
          .prepare(
            "INSERT INTO entries (company,id,kind,data) VALUES (?,?,'contact-channel',?) ON CONFLICT(company,id) DO UPDATE SET data=excluded.data WHERE entries.kind='contact-channel'",
          )
          .bind(id, id, JSON.stringify({ phone, customerPhone }))
          .run();
        return reply({ phone, customerPhone });
      }
      const text = z
        .string()
        .trim()
        .max(2000)
        .parse(form.get("text") ?? "");
      const photo = form.get("photo");
      const key = uid();
      let media = "image";
      requireThat(
        text || (photo instanceof File && photo.size),
        "Envie uma foto ou descreva sua dúvida.",
      );
      if (photo !== null) {
        requireThat(
          photo instanceof File && photo.size > 0 && photo.size <= 4000000,
          "Arquivo inválido ou maior que 4 MB.",
        );
        const data = await photo.arrayBuffer();
        const bytes = new Uint8Array(data);
        const mime = photo.type.split(";")[0];
        const webm =
          bytes[0] === 26 &&
          bytes[1] === 69 &&
          bytes[2] === 223 &&
          bytes[3] === 163;
        const mp4 = String.fromCharCode(...bytes.slice(4, 8)) === "ftyp";
        const type =
          (webm && ["audio/webm", "video/webm"].includes(mime)) ||
          (mp4 && ["audio/mp4", "video/mp4"].includes(mime))
            ? mime
            : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
              ? "image/jpeg"
              : bytes[0] === 137 &&
                  bytes[1] === 80 &&
                  bytes[2] === 78 &&
                  bytes[3] === 71
                ? "image/png"
                : String.fromCharCode(
                      ...bytes.slice(0, 4),
                      ...bytes.slice(8, 12),
                    ) === "RIFFWEBP"
                  ? "image/webp"
                  : "";
        requireThat(type, "Use uma foto, gravação WebM ou MP4.");
        media = type.split("/")[0];
        if (!user.isOwner && media !== "image" && !text) {
          const previous = await db
            .prepare(
              "SELECT data FROM entries WHERE company=? AND kind='chat' ORDER BY rowid DESC LIMIT 1",
            )
            .bind(id)
            .first<{ data: string }>();
          requireThat(
            previous && !JSON.parse(previous.data).closure,
            "Na primeira mensagem, inclua uma descrição ou uma foto.",
          );
        }
        await bucket().put(id + "/" + key, data, {
          httpMetadata: { contentType: type },
        });
      }
      const message = {
        id: key,
        created: Date.now(),
        author: user.name,
        staff: user.isOwner,
        text,
        photo: !!photo,
        media: photo ? media : undefined,
      };
      await db
        .prepare(
          "INSERT INTO entries (company,id,kind,data) VALUES (?,?,'chat',?)",
        )
        .bind(id, key, JSON.stringify(message))
        .run();
      return reply(message, 201);
    }
    if (params.has("photo")) {
      const key = z.string().uuid().parse(params.get("photo"));
      const row = await db
        .prepare(
          "SELECT data FROM entries WHERE company=? AND id=? AND kind='chat'",
        )
        .bind(id, key)
        .first<{ data: string }>();
      requireThat(row && JSON.parse(row.data).photo, "Foto indisponível.", 404);
      const file = await bucket().get(id + "/" + key);
      requireThat(file, "Foto indisponível.", 404);
      return new Response(file.body, {
        headers: {
          "Content-Type": file.httpMetadata?.contentType || "image/webp",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const { results } = await db
      .prepare(
        "SELECT data FROM entries WHERE company=? AND kind='chat' ORDER BY rowid DESC LIMIT 100",
      )
      .bind(id)
      .all<{ data: string }>();
    const channel = await db
      .prepare(
        "SELECT data FROM entries WHERE company=? AND kind='contact-channel'",
      )
      .bind(id)
      .first<{ data: string }>();
    const contact = channel ? JSON.parse(channel.data) : {};
    return reply({
      messages: results.reverse().map((r) => JSON.parse(r.data)),
      phone: contact.phone || "",
      customerPhone: user.isOwner ? contact.customerPhone || "" : undefined,
    });
  } catch (e) {
    if (e instanceof BusinessError)
      return reply({ error: e.message }, e.status);
    if (e instanceof z.ZodError)
      return reply(
        { error: "Confira o texto ou o número com DDI e DDD." },
        400,
      );
    return reply({ error: "Falha no atendimento. Tente novamente." }, 500);
  }
}
export const GET = handle;
export const POST = handle;
