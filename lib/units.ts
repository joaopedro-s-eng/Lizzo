export const units = [
  "un",
  "kg",
  "g",
  "L",
  "ml",
  "m",
  "m²",
  "m³",
  "cx",
  "pct",
  "fardo",
  "dúzia",
  "par",
  "rolo",
  "saco",
];
// Preserve unidades legadas fracionáveis. Novas embalagens inteiras não aceitam frações.
export const wholeUnit = (unit?: string) =>
  /^(un|unid|unidade|fardo|fd|par|d[uú]zia)$/i.test(unit?.trim() ?? "un");
