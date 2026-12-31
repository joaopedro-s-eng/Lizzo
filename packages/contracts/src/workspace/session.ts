import type { Config } from "../companies/config";
import type { Entry } from "../records/entry";
import type { Seat, Register, StaffLog } from "../team/operators";

export type Company = {
  id: string;
  config: Config;
  founder: boolean;
  manager: boolean;
  supportUntil: number | null;
  demo: boolean;
};

export type SupportInfo = {
  founders: { slot: number; name: string }[];
  activeSlot?: number;
  expires: number | null;
  events: {
    slot: number | null;
    revision: number;
    created: number;
    action: string;
    module: string | null;
  }[];
};

export type Member = {
  id: string;
  label: string;
  allowed: string[];
  active: boolean;
  expires: number;
};

export type DirectoryCompany = {
  id: string;
  name: string;
  sector: string;
  created: number | null;
  kind: "client" | "review" | "internal";
  contact: string | null;
  representation: string | null;
  amount: number | null;
  state: string | null;
};

export type Platform = {
  platform: true;
  user: string;
  representation: string;
  spaces: {
    id: string;
    name: string;
    sector: string;
    internal: boolean;
    supportUntil: number | null;
  }[];
  subscriptions: number;
  directory: DirectoryCompany[];
};

export type Session = {
  pixOptions?: { id: string; name: string }[];
  pixMode?: "test" | "bank" | "off";
  seats?: Seat[];
  operator?: Seat;
  registers?: Register[];
  log?: StaffLog[];
  platformAdmin: boolean;
  representation: string;
  account: string;
  evidence?: import("../acceptance/scenarios").Evidence;
  user: string;
  org: Company;
  companies: Company[];
  entries: Entry[];
  members: Member[];
  support?: SupportInfo;
  revision: number;
  hasAI: boolean;
  firebirdOrigin?: string;
};

/** A aba aberta confere se o acesso mudou sem baixar todos os registros da loja. */
export type AccessSnapshot = Pick<
  Company,
  "founder" | "manager" | "supportUntil"
> & {
  account: Session["account"];
  operator?: Seat["id"];
  enabled: Config["enabled"];
};
