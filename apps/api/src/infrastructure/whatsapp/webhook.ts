import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
export const phone = z.string().regex(/^[1-9][0-9]{6,17}$/);
export function signed(raw: Uint8Array, signature: string, secret: string) {
  if (!secret || !/^sha256=[0-9a-f]{64}$/i.test(signature)) return false;
  return timingSafeEqual(
    createHmac("sha256", secret).update(raw).digest(),
    Buffer.from(signature.slice(7), "hex"),
  );
}
export function canReply(last: number, now = Date.now()) {
  return last > 0 && now >= last && now - last < 86400000;
}
export function incoming(payload: unknown, line: string) {
  const outer = z
    .object({
      object: z.literal("whatsapp_business_account"),
      entry: z.array(
        z.object({
          changes: z.array(z.object({ field: z.string(), value: z.unknown() })),
        }),
      ),
    })
    .safeParse(payload);
  if (!outer.success || !line) return [];
  const output: {
    id: string;
    contact: string;
    author: string;
    created: number;
    body: string;
  }[] = [];
  for (const event of outer.data.entry.flatMap((e) => e.changes)) {
    if (event.field !== "messages") continue;
    const value = z
      .object({
        metadata: z.object({ phone_number_id: z.literal(line) }),
        contacts: z
          .array(
            z.object({
              wa_id: z.string(),
              profile: z.object({ name: z.string() }).optional(),
            }),
          )
          .optional(),
        messages: z.array(z.unknown()),
      })
      .safeParse(event.value);
    if (!value.success) continue;
    for (const raw of value.data.messages) {
      const msg = z
        .object({
          id: z.string().min(1).max(512),
          from: phone,
          timestamp: z.coerce.number().int().positive(),
          type: z.string(),
          text: z.object({ body: z.string() }).optional(),
        })
        .safeParse(raw);
      if (!msg.success) continue;
      const m = msg.data;
      const created = m.timestamp * 1000;
      if (
        !Number.isSafeInteger(created) ||
        created > Date.now() + 300000 ||
        m.type === "system" ||
        m.type === "reaction"
      )
        continue;
      output.push({
        id: "wa:" + line + ":" + m.id,
        contact: m.from,
        author:
          value.data.contacts
            ?.find((c) => c.wa_id === m.from)
            ?.profile?.name?.slice(0, 100) || m.from,
        created,
        body:
          m.text?.body.slice(0, 4096) ||
          "Anexo recebido · consulte o WhatsApp Business",
      });
    }
  }
  return output;
}
