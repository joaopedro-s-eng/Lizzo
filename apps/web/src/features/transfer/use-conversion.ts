import { useEffect, useRef, useState } from "react";
import { useUI } from "../../shared/context/workspace";
import { convertFirebird } from "./firebird-client";

export function useConversion(
  setReading: (active: boolean) => void,
  setError: (message: string) => void,
) {
  const { s } = useUI();
  const pending = useRef<AbortController | null>(null);
  const [working, start] = useState(false);
  useEffect(
    () => () => {
      pending.current?.abort();
    },
    [],
  );
  async function run(
    job: Parameters<typeof convertFirebird>[2],
    complete: (result: Awaited<ReturnType<typeof convertFirebird>>) => void,
  ) {
    if (!s.firebirdOrigin || pending.current) return;
    setError("");
    const controller = new AbortController();
    pending.current = controller;
    setReading(true);
    start(true);
    const timer = setTimeout(() => controller.abort("timeout"), 330000);
    try {
      const result = await convertFirebird(
        s.org.id,
        s.firebirdOrigin,
        job,
        controller.signal,
      );
      if (!controller.signal.aborted) complete(result);
    } catch (error) {
      if (controller.signal.aborted) {
        if (controller.signal.reason === "timeout")
          setError("Tempo esgotado. Tente um arquivo menor.");
      } else
        setError(
          error instanceof Error && error.name === "Error"
            ? error.message
            : "Não foi possível converter o arquivo. Confira a conexão, a cópia e o serviço.",
        );
    } finally {
      clearTimeout(timer);
      pending.current = null;
      start(false);
      setReading(false);
    }
  }
  return { run, working, cancel: () => pending.current?.abort() };
}
