export type Invoice = {
  period: string;
  reference: string;
  amount: number;
  state: "aberta" | "simulada" | "paga";
  created: number;
  paidAt?: number;
  url?: string;
};
