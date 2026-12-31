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
