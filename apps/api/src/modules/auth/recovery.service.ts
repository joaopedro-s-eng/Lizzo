import { emailField } from "@lizzo/contracts/auth/email";
import { validNewPassword } from "@lizzo/contracts/auth/password-policy";
import { database as db, clientAddress, deferMail } from "@lizzo/api/runtime";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { requireThat } from "@lizzo/domain/errors";
import {
  recoveryMailer,
  resetMinutes,
} from "../../infrastructure/email/recovery-mail";
import { digest, derive, throttle, passwordBytes } from "./credentials";
import { type Account, requireLogin, reply } from "./session.service";

const resetToken = z.string().regex(/^[a-f0-9]{64}$/);

const resetKey = (token: string) => digest("recovery:" + token);

const invalidLink =
  "Este link é inválido, expirou ou já foi usado. Solicite um novo link.";

const recoveryInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("recover"), email: emailField }).strict(),
  z.object({ action: z.literal("recover-me") }).strict(),
  z.object({ action: z.literal("check-reset"), token: resetToken }).strict(),
  z
    .object({
      action: z.literal("reset"),
      token: resetToken,
      password: z.string().refine(validNewPassword),
      confirmation: z.string().refine(validNewPassword),
    })
    .strict(),
]);

export async function recover(r: Request, raw: unknown, binding: string) {
  const data = recoveryInput.parse(raw);
  const source = binding + ":" + clientAddress(r);
  if (data.action === "recover" || data.action === "recover-me") {
    const email =
      data.action === "recover" ? data.email : (await requireLogin(r)).email;
    const send = recoveryMailer();
    await throttle("recovery-source:" + source, 18);
    await throttle("recovery-email:" + email, 3);
    const token = randomBytes(32).toString("hex");
    const key = resetKey(token);
    const change = await db()
      .prepare(
        "UPDATE accounts SET reset_digest=?,reset_expires=? WHERE email=?",
      )
      .bind(key, Date.now() + resetMinutes * 60000, email)
      .run();
    // Mesma resposta para e-mails cadastrados e desconhecidos. A entrega não retarda a resposta.
    if (change.meta.changes)
      deferMail(async () => {
        try {
          await send(email, token);
        } catch {
          console.error("Lizzo · Falha na entrega da recuperação de senha.");
          // Uma falha atrasada não pode invalidar o link de uma solicitação mais recente.
          await db()
            .prepare(
              "UPDATE accounts SET reset_digest=NULL,reset_expires=NULL WHERE reset_digest=?",
            )
            .bind(key)
            .run()
            .catch(() =>
              console.error(
                "Lizzo · Falha ao invalidar recuperação não entregue.",
              ),
            );
        }
      });
    return reply({ accepted: true });
  }
  await throttle("recovery-link:" + source, 40);
  const key = resetKey(data.token);
  const account = await db()
    .prepare(
      "SELECT id,salt,hash FROM accounts WHERE reset_digest=? AND reset_expires>?",
    )
    .bind(key, Date.now())
    .first<Account>();
  requireThat(account, invalidLink, 400);
  if (data.action === "check-reset") return reply({ valid: true });
  requireThat(
    data.password === data.confirmation,
    "A confirmação está diferente da nova senha.",
  );
  requireThat(
    !timingSafeEqual(
      derive(data.password, account.salt),
      passwordBytes(account.hash),
    ),
    "Escolha uma senha diferente da anterior.",
  );
  const salt = randomBytes(16).toString("hex");
  const hash = derive(data.password, salt).toString("hex");
  // A transação só encerra sessões se esta requisição consumiu o link.
  const [changed] = await db().batch([
    db()
      .prepare(
        `UPDATE accounts SET salt=?,hash=?,reset_digest=NULL,reset_expires=NULL
      WHERE id=? AND reset_digest=? AND reset_expires>? AND hash=?`,
      )
      .bind(salt, hash, account.id, key, Date.now(), account.hash),
    db()
      .prepare(
        "DELETE FROM sessions WHERE account=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND hash=?)",
      )
      .bind(account.id, account.id, hash),
  ]);
  requireThat(changed.meta.changes, invalidLink, 400);
  return reply({ signedIn: false }, r);
}
