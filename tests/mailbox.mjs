// Receptor efêmero de mensagens sintéticas. Sem e-mail externo, arquivos ou link em log.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

let box;
const messages = [];
const key = "test-only-" + randomUUID();
export async function enableMailbox(origin) {
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  if (!box) {
    box = createServer(async (request, response) => {
      if (
        request.method !== "POST" ||
        request.url !== "/emails" ||
        request.headers.authorization !== "Bearer " + key
      ) {
        response.writeHead(403).end();
        return;
      }
      let payload = "";
      for await (const chunk of request) payload += chunk;
      const entry = JSON.parse(payload);
      if (entry.to.length !== 1 || !entry.to[0].endsWith("@example.test")) {
        response.writeHead(400).end();
        return;
      }
      messages.push(entry);
      response
        .writeHead(200, { "Content-Type": "application/json" })
        .end('{"id":"mock"}');
    });
    box.listen(0, "127.0.0.1");
    await once(box, "listening");
    box.unref();
  }
  return {
    LIZZO_APP_URL: origin,
    LIZZO_TEST_MAIL_PORT: String(box.address().port),
    LIZZO_EMAIL_FROM: "senha@example.test",
    RESEND_API_KEY: key,
  };
}
export function mailboxEnabled() {
  return Boolean(box);
}
export async function nextLink(user, origin) {
  for (let i = 0; i < 150 && !messages.length; i++) await delay(50);
  const message = messages.shift();
  assert(message, "O receptor local não recebeu o e-mail de recuperação.");
  assert.deepEqual(message.to, [user + "@example.test"]);
  assert.equal(message.from, "Lizzo <senha@example.test>");
  assert(message.subject.includes("senha"));
  const match = message.text.match(/https?:\/\/[^\s]+/);
  assert(match, "Mensagem sem link");
  const url = new URL(match[0]);
  assert.equal(url.origin, origin);
  assert.equal(url.pathname, "/redefinir-senha");
  assert.equal(url.search, "");
  const token = new URLSearchParams(url.hash.slice(1)).get("token");
  assert(/^[0-9a-f]{64}$/.test(token));
  return token;
}
export function assertNoMail() {
  assert.equal(messages.length, 0);
}
export function closeMailbox() {
  if (!box) return;
  box.close();
  box.closeAllConnections();
  box = undefined;
  messages.length = 0;
}
