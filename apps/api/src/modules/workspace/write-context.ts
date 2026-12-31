import type { Statement } from "../../infrastructure/database/storage";
import type { Config } from "@lizzo/contracts/companies/config";
import {
  type Context,
  type OrgRecord,
  company,
} from "../companies/companies.repository";

export type WriteContext = {
  id: string;
  user: Context;
  row: OrgRecord;
  org: ReturnType<typeof company>;
  config: Config;
  data: Record<string, unknown>;
  op: string;
  requestId: string;
  statements: Statement[];
};
