import { createContext, useContext } from "react";
import type { Entry } from "@lizzo/contracts/records/entry";
import type { Session } from "@lizzo/contracts/workspace/session";
import type { Range } from "@lizzo/domain/format/dates";

export type DialogState = {
  type: string;
  kind?: string;
  item?: Entry;
  key?: string;
};

export type Body = Record<string, unknown>;

export type Result = Session & { invite?: string };

type UI = {
  s: Session;
  go: (k: string) => void;
  show: (m: DialogState | null) => void;
  save: (
    op: string,
    body: Body,
    notice?: string,
    close?: boolean,
  ) => Promise<Result>;
  busy: boolean;
  message: (s: string) => void;
  page: string;
  openOrg: (id: string) => void;
  range: Range;
  setRange: (r: Range) => void;
};

export const UIContext = createContext<UI>(null!);

export const useUI = () => useContext(UIContext);
