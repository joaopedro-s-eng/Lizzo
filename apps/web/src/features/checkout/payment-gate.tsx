"use client";
import { useState, useEffect, useRef } from "react";
import { CircleCheck, Clock3, Copy, ShieldCheck, X } from "lucide-react";
import { formatMoney } from "@lizzo/domain/format/money";
import { uid } from "@lizzo/domain/records/identity";
import { asCents } from "@lizzo/domain/sales/cart";
import type { PixState } from "@lizzo/contracts/payments/pix";
import { post } from "../../shared/http/client";
import { useUI, type Body, type Result } from "../../shared/context/workspace";
import "./payment-gate.css";

type Charge = {
  op: "sell" | "settle";
  body: Body;
  method: string;
  amount: number;
  done?: (result: Result, request: string) => void;
};
export function useCharge() {
  const [order, select] = useState<Charge>();
  return {
    charge: select,
    prompt: order ? (
      <PaymentGate order={order} close={() => select(undefined)} />
    ) : null,
  };
}
function QR({ code }: { code: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let live = true;
    void import("@zxing/library")
      .then(({ QRCodeWriter, BarcodeFormat }) => {
        if (!live || !canvas.current) return;
        const bits = new QRCodeWriter().encode(
          code,
          BarcodeFormat.QR_CODE,
          0,
          0,
          new Map(),
        );
        const size = bits.getWidth(),
          scale = 6;
        const node = canvas.current;
        node.width = node.height = size * scale;
        const ctx = node.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, node.width, node.height);
        ctx.fillStyle = "#000";
        for (let x = 0; x < size; x++)
          for (let y = 0; y < size; y++)
            if (bits.get(x, y))
              ctx.fillRect(x * scale, y * scale, scale, scale);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [code]);
  return failed ? (
    <p className="error">Não foi possível exibir o QR. Use o código abaixo.</p>
  ) : (
    <canvas ref={canvas} aria-label="QR Code do Pix" role="img" />
  );
}
function PaymentGate({ order, close }: { order: Charge; close: () => void }) {
  const { s, busy, save } = useUI();
  const [request] = useState(uid);
  const { op, body, method, amount, done } = order;
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<PixState>();
  const [error, warn] = useState(""),
    [reference, setReference] = useState(""),
    [confirmed, confirm] = useState(false);
  const [checking, check] = useState(false),
    [copied, copy] = useState(false);
  const [cash, setCash] = useState("");
  const lock = useRef(false);
  const pix = method === "Pix",
    money = method === "Dinheiro";
  const paid = asCents(cash);
  const can = pix
    ? state?.confirmed
    : money
      ? paid !== null && paid >= amount
      : confirmed && reference.trim().length >= 3;
  const [base] = useState(() => ({
    ...body,
    op,
    request,
    id: s.org.id,
    revision: s.revision,
    operatorId: s.operator?.id,
  }));
  const [retry, reload] = useState(0);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    if (!pix || s.pixMode === "off") return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async (first: boolean) => {
      if (!active) return;
      if (!lock.current) {
        lock.current = true;
        check(true);
        try {
          const result = await post<PixState>({
            ...base,
            pixAction: first ? "generate" : "check",
          });
          if (!active) return;
          setState(result);
          warn("");
          if (result.demo || result.confirmed) return;
        } catch (e) {
          if (active) warn((e as Error).message);
          if (first) return;
        } finally {
          lock.current = false;
          if (active) check(false);
        }
      }
      if (active) timer = setTimeout(() => void poll(false), 5500);
    };
    const init = setTimeout(() => void poll(true), 0);
    return () => {
      active = false;
      clearTimeout(init);
      clearTimeout(timer);
    };
  }, [base, pix, s.pixMode, retry]);
  async function simulate() {
    if (lock.current) return;
    lock.current = true;
    check(true);
    try {
      setState(await post<PixState>({ ...base, pixAction: "simulate" }));
      warn("");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock.current = false;
      check(false);
    }
  }
  function leave() {
    if (busy || checking) return;
    if (
      state &&
      !state.demo &&
      !window.confirm(
        "Voltar não cancela o Pix no banco. Confira o extrato antes de iniciar outra cobrança.",
      )
    )
      return;
    close();
  }
  async function finish() {
    if (!can || busy || lock.current) return;
    lock.current = true;
    try {
      const result = await save(
        op,
        {
          ...body,
          request,
          ...(pix
            ? {}
            : money
              ? { cashReceived: paid }
              : {
                  paymentReference: reference.trim(),
                  paymentConfirmed: confirmed,
                }),
        },
        done ? "" : "Pagamento registrado.",
        !done,
      );
      close();
      done?.(result, request);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock.current = false;
    }
  }
  return (
    <dialog
      aria-label="Verificar pagamento"
      className="payment-gate"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        leave();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="dialog">
        <div className="flex between">
          <h2>{method}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Voltar ao pedido"
            disabled={busy || checking}
            onClick={leave}
          >
            <X />
          </button>
        </div>
        <strong className="pay-value">{formatMoney(amount)}</strong>
        {pix ? (
          s.pixMode === "off" ? (
            <p className="error">
              Pix indisponível. O titular precisa selecionar uma conta com
              consulta de recebimentos em Configurações → Identidade visual.
            </p>
          ) : state ? (
            <>
              <div
                className={"pay-state " + (state.confirmed ? "is-paid" : "")}
                role="status"
              >
                {state.confirmed ? <CircleCheck /> : <Clock3 />}
                {state.confirmed
                  ? "Pagamento confirmado"
                  : "Aguardando pagamento"}
              </div>
              {state.demo && (
                <strong className="pay-demo">
                  Teste local · QR sem valor bancário
                </strong>
              )}
              {!state.confirmed && (
                <>
                  <QR code={state.code} />
                  <small>
                    {state.bank} · {state.txid}
                  </small>
                  {state.demo ? (
                    <button
                      type="button"
                      className="outline"
                      onClick={simulate}
                      disabled={checking}
                    >
                      Simular crédito no banco
                    </button>
                  ) : (
                    <>
                      <input
                        readOnly
                        aria-label="Pix Copia e Cola"
                        value={state.code}
                        onFocus={(e) => e.target.select()}
                      />
                      <button
                        type="button"
                        className="outline"
                        onClick={() =>
                          navigator.clipboard
                            .writeText(state.code)
                            .then(() => copy(true))
                            .catch(() =>
                              warn("Selecione e copie o código manualmente."),
                            )
                        }
                      >
                        <Copy />
                        {copied ? "Código copiado" : "Copiar código Pix"}
                      </button>
                      <small>
                        O caixa consulta o banco automaticamente. Use este QR
                        uma única vez.
                      </small>
                    </>
                  )}
                </>
              )}
            </>
          ) : !error ? (
            <p role="status">Preparando o QR Code…</p>
          ) : null
        ) : money ? (
          <>
            <label>
              Dinheiro recebido (R$)
              <input
                inputMode="decimal"
                value={cash}
                onChange={(e) => setCash(e.target.value)}
              />
            </label>
            <small>
              {paid !== null && paid >= amount
                ? "Troco " + formatMoney(paid - amount)
                : "Informe o valor integral recebido."}
            </small>
          </>
        ) : (
          <>
            <label>
              Autorização ou referência do pagamento
              <input
                placeholder="Ex. NSU da maquininha"
                maxLength={64}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </label>
            <small>
              Conferência manual. Não informe dados de cartão, CPF ou senha.
            </small>
            <label className="pay-confirm">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />
              Conferi a aprovação e o valor na maquininha ou no extrato da loja.
            </label>
          </>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
            {pix && !state && (
              <button
                type="button"
                className="outline"
                onClick={() => reload(retry + 1)}
              >
                Tentar novamente
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          className="primary"
          disabled={!can || busy || checking}
          onClick={finish}
        >
          <ShieldCheck />
          {busy
            ? "Registrando…"
            : op === "sell"
              ? "Concluir venda"
              : "Registrar recebimento"}
        </button>
      </div>
    </dialog>
  );
}
