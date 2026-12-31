"use client";

import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import type { Box } from "@lizzo/contracts/support/whatsapp";
import { post } from "./whatsapp-client";

type SDK = {
  init: (config: object) => void;
  login: (
    cb: (result: { authResponse?: { code: string } }) => void,
    opts: object,
  ) => void;
};

export function Connect({ box }: { box: Box }) {
  const [sdk, load] = useState<SDK>(),
    [error, fail] = useState(""),
    [busy, work] = useState(false);
  const details = useRef<{ line?: string; waba?: string; code?: string }>({});
  const connect = () => {
    const data = details.current;
    if (!data.line || !data.waba || !data.code) return;
    details.current = {};
    work(true);
    post({ action: "connect", ...data })
      .then(() => location.reload())
      .catch((e) => {
        fail(e.message);
        work(false);
      });
  };
  useEffect(() => {
    if (!box.appId) return;
    let live = true;
    const init = () => {
      const fb = (window as Window & { FB?: SDK }).FB;
      if (!live || !fb) return;
      fb.init({
        appId: box.appId,
        version: "v25.0",
        cookie: false,
        xfbml: false,
      });
      load(fb);
    };
    let script = document.querySelector<HTMLScriptElement>("#wa-meta-sdk");
    if (!script) {
      script = document.createElement("script");
      script.src = "https://connect.facebook.net/pt_BR/sdk.js";
      script.id = "wa-meta-sdk";
      script.async = true;
      document.head.appendChild(script);
    }
    function event(e: MessageEvent) {
      if (
        !["https://www.facebook.com", "https://web.facebook.com"].includes(
          e.origin,
        )
      )
        return;
      try {
        const payload =
          typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (payload?.type !== "WA_EMBEDDED_SIGNUP") return;
        if (
          payload.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" ||
          payload.event === "FINISH"
        ) {
          details.current = {
            ...details.current,
            line: payload.data.phone_number_id,
            waba: payload.data.waba_id,
          };
          connect();
        } else if (payload.event === "ERROR" || payload.event === "CANCEL") {
          details.current = {};
          work(false);
          fail("Conexão não concluída.");
        }
      } catch {
        return;
      }
    }
    script.addEventListener("load", init);
    init();
    window.addEventListener("message", event);
    return () => {
      live = false;
      script.removeEventListener("load", init);
      window.removeEventListener("message", event);
    };
  }, [box.appId]);
  return (
    <div className="card staff-panel stack">
      <MessageCircle />
      <h2>Conectar WhatsApp Business</h2>
      <p>
        Use o número de atendimento da plataforma. As novas conversas recebidas
        aparecerão aqui.
      </p>
      {box.appId ? (
        <>
          <p>
            Entre na Meta e escolha sua conta do WhatsApp Business. Se aparecer
            um QR Code, leia-o no aplicativo e confirme a conexão.
          </p>
          <button
            disabled={!sdk || busy}
            className="primary"
            onClick={() => {
              fail("");
              work(true);
              details.current = {};
              sdk?.login(
                (response) => {
                  if (!response.authResponse?.code) {
                    work(false);
                    fail("Autorização cancelada.");
                    return;
                  }
                  details.current.code = response.authResponse.code;
                  connect();
                },
                {
                  config_id: box.configId,
                  response_type: "code",
                  override_default_response_type: true,
                  extras: {
                    featureType: "whatsapp_business_app_onboarding",
                    sessionInfoVersion: "3",
                    setup: {},
                  },
                },
              );
            }}
          >
            Conectar pela Meta
          </button>
          {busy && (
            <button
              className="outline"
              onClick={() => {
                details.current = {};
                work(false);
              }}
            >
              Cancelar
            </button>
          )}
        </>
      ) : (
        <p>
          O administrador técnico precisa configurar o aplicativo da Meta e o
          webhook HTTPS para liberar a conexão. O chat do sistema continua
          disponível.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
