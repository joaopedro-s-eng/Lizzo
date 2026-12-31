"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { IScannerControls } from "@zxing/browser";
import { X } from "lucide-react";
import { normalizeGtin } from "@lizzo/domain/inventory/gtin";
import "./barcode-camera.css";

function cameraError(error: unknown) {
  switch (error instanceof Error && error.name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Acesso à câmera bloqueado. Permita o acesso no navegador e tente novamente ou digite o código.";
    case "NotFoundError":
      return "Nenhuma câmera encontrada. Digite o código ou use um leitor USB.";
    case "NotReadableError":
      return "A câmera pode estar em uso. Feche outros aplicativos ou digite o código.";
    default:
      return "Não foi possível iniciar a leitura. Tente novamente ou digite o código.";
  }
}

export default function BarcodeCamera({
  allowSku = false,
  onRead,
  onClose,
}: {
  allowSku?: boolean;
  onRead: (value: string) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const read = useEffectEvent(onRead);

  useEffect(() => {
    const preview = video.current!;
    let active = true;
    let stream: MediaStream | undefined;
    let controls: IScannerControls | undefined;

    function stop() {
      active = false;
      controls?.stop();
      stream?.getTracks().forEach((track) => track.stop());
      if (preview.srcObject === stream) preview.srcObject = null;
    }

    function fail(message: string) {
      if (!active) return;
      stop();
      setError(message);
    }

    async function start() {
      if (!window.isSecureContext)
        return fail(
          "Para usar a câmera, abra o sistema por HTTPS ou digite o código.",
        );
      if (!navigator.mediaDevices?.getUserMedia)
        return fail(
          "Este navegador não oferece acesso à câmera. Digite o código ou use um leitor USB.",
        );

      const [
        { BrowserMultiFormatOneDReader },
        { BarcodeFormat, DecodeHintType },
      ] = await Promise.all([
        import("@zxing/browser"),
        import("@zxing/library"),
      ]);
      if (!active) return;
      const formats = [
        BarcodeFormat.EAN_8,
        BarcodeFormat.EAN_13,
        BarcodeFormat.UPC_A,
        BarcodeFormat.ITF,
        ...(allowSku ? [BarcodeFormat.CODE_128] : []),
      ];
      const reader = new BrowserMultiFormatOneDReader(
        new Map([[DecodeHintType.POSSIBLE_FORMATS, formats]]),
        { delayBetweenScanAttempts: 200 },
      );
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
      });
      // A permissão pode ter sido concedida depois de fechar o formulário.
      if (!active) return stop();
      stream
        .getVideoTracks()[0]
        ?.addEventListener("ended", () =>
          fail(
            "A câmera foi desconectada. Tente novamente ou digite o código.",
          ),
        );
      preview.srcObject = stream;
      await preview.play();
      if (!active) return;
      setReady(true);
      controls = reader.scan(
        preview,
        (result) => {
          if (!active || !result) return;
          const text = result.getText();
          if (
            result.getBarcodeFormat() === BarcodeFormat.ITF &&
            text.length !== 14
          )
            return;
          if (
            allowSku &&
            result.getBarcodeFormat() === BarcodeFormat.CODE_128
          ) {
            stop();
            read(text);
            return;
          }
          const gtin = normalizeGtin(text);
          if (!gtin) return;
          stop();
          read(gtin);
        },
        (failure) => {
          if (failure) fail(cameraError(failure));
        },
      );
      // O primeiro quadro já pode conter um código válido.
      if (!active) controls.stop();
    }

    start().catch((failure) => fail(cameraError(failure)));
    return stop;
  }, [allowSku]);

  return (
    <section
      className="barcode-camera span"
      aria-label="Leitor de código de barras"
    >
      <div className="flex between">
        {error ? (
          <p role="alert" className="error">
            {error}
          </p>
        ) : (
          <p role="status">
            {ready
              ? "Centralize o código de barras na moldura."
              : "Abrindo a câmera…"}
          </p>
        )}
        <button
          type="button"
          className="icon"
          aria-label="Fechar câmera"
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </button>
      </div>
      {!error && (
        <div className="barcode-camera-frame">
          <video ref={video} muted playsInline aria-hidden="true" />
        </div>
      )}
    </section>
  );
}
