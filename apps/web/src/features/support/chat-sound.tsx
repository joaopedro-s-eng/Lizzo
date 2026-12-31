"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";

const key = "lizzo-support-sound";
let context: AudioContext | undefined;
let last = 0;
function enabled() {
  try {
    return localStorage.getItem(key) !== "off";
  } catch {
    return false;
  }
}
function subscribe(fn: () => void) {
  window.addEventListener("storage", fn);
  window.addEventListener(key, fn);
  return () => {
    window.removeEventListener("storage", fn);
    window.removeEventListener(key, fn);
  };
}
function unlock() {
  if (!enabled() || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {
    /* A notificação visual continua disponível. */
  }
}
export function useChatSound() {
  useEffect(() => {
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
}
export function playNotice() {
  if (
    !enabled() ||
    !context ||
    context.state !== "running" ||
    Date.now() - last < 750
  )
    return;
  last = Date.now();
  const t = context.currentTime,
    source = context.createOscillator(),
    gain = context.createGain();
  source.type = "sine";
  source.frequency.setValueAtTime(520, t);
  source.frequency.exponentialRampToValueAtTime(960, t + 0.06);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.095, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  source.connect(gain).connect(context.destination);
  source.start(t);
  source.stop(t + 0.25);
}
export function ChatSoundToggle() {
  const on = useSyncExternalStore(subscribe, enabled, () => true);
  const label = on ? "Silenciar avisos do chat" : "Ativar som do chat";
  return (
    <button
      type="button"
      className="icon"
      title={label}
      aria-label={label}
      aria-pressed={on}
      onClick={() => {
        try {
          localStorage.setItem(key, on ? "off" : "on");
          window.dispatchEvent(new Event(key));
          if (!on) unlock();
        } catch {
          /* armazenamento indisponível */
        }
      }}
    >
      {on ? <Volume2 /> : <VolumeX />}
    </button>
  );
}
