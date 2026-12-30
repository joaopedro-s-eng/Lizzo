export const decimal = (cents: number) =>
  (cents / 100).toFixed(2).replace(".", ",");
export function csvText(rows: string[][]) {
  const escape = (value: string) =>
    '"' +
    (/^\s*[=+@-]/.test(value) && !/^-\d+(,\d+)?$/.test(value) ? "'" : "") +
    value.replaceAll('"', '""') +
    '"';
  return "\uFEFF" + rows.map((row) => row.map(escape).join(";")).join("\r\n");
}
export function downloadCsv(rows: string[][], name: string) {
  const blob = new Blob([csvText(rows)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
}
