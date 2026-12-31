"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X, LoaderCircle } from "lucide-react";
import { useUI } from "../context/workspace";

export function Dialog({
  title,
  children,
  wide = false,
  onClose,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
  onClose?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { show, busy } = useUI();
  const dismiss = onClose ?? (() => show(null));
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current && !busy) dismiss();
      }}
    >
      <div className="dialog">
        <div className="flex between dialog-head">
          <h2>{title}</h2>
          <button
            type="button"
            disabled={busy}
            className="icon"
            aria-label="Fechar"
            onClick={dismiss}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Footer({
  action = "Salvar",
  disabled = false,
}: {
  action?: string;
  disabled?: boolean;
}) {
  const { busy, show } = useUI();
  return (
    <footer className="actions">
      <button
        type="button"
        className="outline"
        onClick={() => show(null)}
        disabled={busy}
      >
        Cancelar
      </button>
      <button className="primary" disabled={busy || disabled}>
        {busy && <LoaderCircle className="spin" />}
        {action}
      </button>
    </footer>
  );
}
