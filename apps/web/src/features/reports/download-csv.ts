import { csvText } from "@lizzo/domain/reports/csv";

export function downloadCsv(rows: string[][], name: string) {
  const blob = new Blob([csvText(rows)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
}
