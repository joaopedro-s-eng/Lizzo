"use client";

import { timestamp } from "@lizzo/domain/format/dates";
import { initials } from "../../shared/ui/icons";

export const day = (ms: number) => timestamp(ms).slice(0, 10);

export const hour = (ms: number) => timestamp(ms).slice(-8, -3);

export const normalize = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function Avatar({ name }: { name: string }) {
  return (
    <span className="chat-avatar" aria-hidden="true">
      {initials(name)}
    </span>
  );
}
