export const formatMoney = (v: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    v / 100,
  );

export const numeric = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
