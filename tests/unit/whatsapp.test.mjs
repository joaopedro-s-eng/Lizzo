import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  canReply,
  signed,
  incoming,
} from "../../apps/api/src/infrastructure/whatsapp/webhook.ts";

test("webhook valida assinatura e linha de atendimento", () => {
  const payload = {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            field: "messages",
            value: {
              metadata: { phone_number_id: "321123" },
              messages: [
                {
                  id: "abc",
                  from: "5511000000000",
                  type: "text",
                  timestamp: "1730000000",
                  text: { body: "Olá" },
                },
              ],
            },
          },
        ],
      },
    ],
  };
  const raw = Buffer.from(JSON.stringify(payload)),
    signature =
      "sha256=" + createHmac("sha256", "example").update(raw).digest("hex");
  assert(signed(raw, signature, "example"));
  assert(!signed(Buffer.from("x"), signature, "example"));
  assert(!signed(raw, "", "example"));
  assert.equal(incoming(payload, "321123")[0].body, "Olá");
  assert.deepEqual(incoming(payload, "4321"), []);
});
test("janela de resposta do WhatsApp", () => {
  assert(canReply(1, 86400000));
  assert(!canReply(1, 86400001));
  assert(!canReply(0));
});
