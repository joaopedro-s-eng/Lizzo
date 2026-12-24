"use client";
import { Mic, MonitorPlay, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
export function Capture({
  onFile,
  fail,
  active,
  disabled,
}: {
  onFile: (f: File) => void;
  fail: (v: string) => void;
  active: (v: boolean) => void;
  disabled: boolean;
}) {
  const [mode, setMode] = useState(""),
    [seconds, time] = useState(0);
  const stop = useRef<null | ((discard: boolean) => void)>(null);
  useEffect(
    () => () => {
      stop.current?.(true);
    },
    [],
  );
  async function start(screen: boolean) {
    if (stop.current || disabled) return;
    fail("");
    if (
      !navigator.mediaDevices ||
      !window.MediaRecorder ||
      (screen && !navigator.mediaDevices.getDisplayMedia)
    ) {
      fail(
        "Gravação indisponível neste navegador. Use HTTPS ou localhost em um navegador compatível.",
      );
      return;
    }
    if (
      screen &&
      !window.confirm(
        "Escolha apenas a janela do erro. Oculte senhas, notificações e informações pessoais. A gravação não inclui áudio e termina em até 40 segundos.",
      )
    )
      return;
    let stream: MediaStream | undefined,
      rec: MediaRecorder | undefined,
      timer: number | undefined;
    let canceled = false;
    const cleanup = () => {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (stop.current === finish) stop.current = null;
    };
    const finish = (discard: boolean) => {
      canceled = discard;
      if (rec?.state === "recording") rec.stop();
      cleanup();
      if (discard) {
        setMode("");
        active(false);
      }
    };
    stop.current = finish;
    active(true);
    setMode("Aguardando permissão");
    time(0);
    try {
      stream = screen
        ? await navigator.mediaDevices.getDisplayMedia({
            video: {
              frameRate: { ideal: 12, max: 15 },
              width: { ideal: 1280 },
            },
            audio: false,
          })
        : await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
      if (canceled) {
        cleanup();
        return;
      }
      const kind = screen ? "video" : "audio";
      const mimeType = [kind + "/webm", kind + "/mp4"].find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      if (!mimeType) throw Error();
      const chunks: Blob[] = [];
      let size = 0;
      rec = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 550000,
        audioBitsPerSecond: 64000,
      });
      rec.ondataavailable = (e) => {
        if (canceled) return;
        chunks.push(e.data);
        size += e.data.size;
        if (size >= 3600000 && rec?.state === "recording") finish(false);
      };
      rec.onstop = () => {
        cleanup();
        if (canceled) return;
        active(false);
        setMode("");
        if (!size || size > 4000000) {
          fail("Gravação vazia ou muito grande. Grave um trecho menor.");
          return;
        }
        onFile(
          new File(
            chunks,
            (screen ? "tela" : "audio") + "." + mimeType.split("/")[1],
            { type: mimeType },
          ),
        );
      };
      rec.onerror = () => {
        finish(true);
        fail("Falha ao gravar. Tente novamente.");
      };
      stream.getTracks().forEach((t) => {
        t.onended = () => finish(false);
      });
      rec.start(500);
      setMode(screen ? "Gravando tela" : "Gravando áudio");
      const startTime = Date.now();
      timer = window.setInterval(() => {
        const value = Math.floor((Date.now() - startTime) / 1000);
        time(value);
        if (value >= (screen ? 40 : 60)) finish(false);
      }, 500);
    } catch {
      cleanup();
      if (!canceled) {
        active(false);
        setMode("");
        fail(
          "Gravação cancelada ou indisponível. Verifique as permissões do navegador.",
        );
      }
    }
  }
  return mode ? (
    <div className="capture-actions">
      <span role="status">
        {mode} · {seconds}s
      </span>
      {mode.startsWith("Gravando") && (
        <button
          type="button"
          className="outline"
          onClick={() => stop.current?.(false)}
        >
          <Square />
          Parar
        </button>
      )}
      <button
        className="icon"
        aria-label="Descartar gravação"
        type="button"
        onClick={() => stop.current?.(true)}
      >
        <X />
      </button>
    </div>
  ) : (
    <>
      <button
        type="button"
        className="icon"
        title="Gravar áudio"
        aria-label="Gravar áudio"
        disabled={disabled}
        onClick={() => start(false)}
      >
        <Mic />
      </button>
      <button
        type="button"
        className="icon"
        title="Gravar tela sem áudio"
        aria-label="Gravar tela"
        disabled={disabled}
        onClick={() => start(true)}
      >
        <MonitorPlay />
      </button>
    </>
  );
}
