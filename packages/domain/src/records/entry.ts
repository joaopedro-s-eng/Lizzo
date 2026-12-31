import { uid } from "./identity";
import type { Entry } from "@lizzo/contracts/records/entry";
import { today } from "../format/dates";

export const emptyRecord = (
  kind: string,
  name: string,
  date = today(),
): Entry => ({
  id: uid(),
  kind,
  name,
  date,
  created: Date.now(),
  amount: 0,
  status: "Ativo",
  category: "",
});
