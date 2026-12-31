import { database } from "@lizzo/api/runtime";
import { requireThat } from "@lizzo/domain/errors";
import type { WriteContext } from "./write-context";
import { conflict } from "./responses";

export async function checkRevision({
  id,
  user,
  requestId,
  row,
  data,
  op,
}: WriteContext) {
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
    return { repeat: true, hasPixOrder: false };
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

  return { repeat: false, hasPixOrder };
}
