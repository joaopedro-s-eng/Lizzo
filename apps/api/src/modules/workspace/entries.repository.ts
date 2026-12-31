import { database } from "@lizzo/api/runtime";
import type { Entry } from "@lizzo/contracts/records/entry";

export function writeRows(org: string, rows: Entry[]) {
  const queries = [];
  for (let i = 0; i < rows.length; i += 20) {
    const part = rows.slice(i, i + 20);
    const values = part.map(() => "(?,?,?,?)").join(",");
    queries.push(
      database()
        .prepare(
          "INSERT INTO entries (company,id,kind,data) VALUES " +
            values +
            " ON CONFLICT(company,id) DO UPDATE SET data=excluded.data",
        )
        .bind(...part.flatMap((e) => [org, e.id, e.kind, JSON.stringify(e)])),
    );
  }
  return queries;
}
