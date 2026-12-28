// BR Code estático. Os campos do QR são ASCII e os valores monetários entram em centavos.
import { z } from "zod";
export const pixKey = z
  .string()
  .trim()
  .regex(
    /^(?:[0-9]{11}|[0-9]{14}|\+[1-9]\d{7,14}|[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i,
  )
  .max(77);
const tag = (id: string, value: string) =>
  id + String(value.length).padStart(2, "0") + value;
const clean = (s: string, n: number) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 .-]/gi, " ")
    .trim()
    .slice(0, n);
export function pixCode(
  key: string,
  recipient: string,
  city: string,
  amount: number,
  txid: string,
) {
  const name = clean(recipient, 25),
    town = clean(city, 15);
  if (
    !name ||
    !town ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 99999999999 ||
    !/^[A-Za-z0-9]{1,25}$/.test(txid)
  )
    throw Error("Dados do Pix inválidos.");
  const raw =
    "000201" +
    tag("26", tag("00", "br.gov.bcb.pix") + tag("01", pixKey.parse(key))) +
    "520400005303986" +
    tag("54", (amount / 100).toFixed(2)) +
    "5802BR" +
    tag("59", name) +
    tag("60", town) +
    tag("62", tag("05", txid)) +
    "6304";
  let crc = 0xffff;
  for (const ch of raw) {
    crc ^= ch.charCodeAt(0) << 8;
    for (let n = 0; n < 8; n++)
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return raw + crc.toString(16).toUpperCase().padStart(4, "0");
}
export type PixOrder = { txid: string; amount: number; created: number };
export function confirmedTransfer(data: unknown, order: PixOrder, key: string) {
  const result = z.object({ pix: z.array(z.unknown()) }).safeParse(data);
  if (!result.success) return;
  const item = z.object({
    txid: z.string(),
    chave: z.string(),
    valor: z.string().regex(/^\d{1,9}\.\d{2}$/),
    horario: z.string(),
    endToEndId: z.string().regex(/^E[A-Za-z0-9]{31}$/),
    devolucoes: z.array(z.unknown()).optional(),
  });
  const found = result.data.pix.flatMap((value) => {
    const parsed = item.safeParse(value);
    if (!parsed.success) return [];
    const r = parsed.data,
      time = Date.parse(r.horario);
    return r.txid === order.txid &&
      r.chave === key &&
      !r.devolucoes?.length &&
      time >= order.created - 1000 &&
      time <= Date.now() + 60000 &&
      Math.round(Number(r.valor) * 100) === order.amount
      ? [r.endToEndId]
      : [];
  });
  return found.length === 1 ? found[0] : undefined;
}
export type PixState = {
  code: string;
  txid: string;
  amount: number;
  demo: boolean;
  bank: string;
  confirmed: boolean;
};
