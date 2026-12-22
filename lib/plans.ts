export const simpleModules = [
  "sales",
  "stock",
  "finance",
  "clients",
  "reports",
];
export const leadStates = ["Nova", "Em contato", "Concluída"] as const;
export const priceCents = 14000;
export type Lead = {
  id: string;
  name: string;
  email: string;
  business: string;
  sector: string;
  phone: string;
  details: string;
  created: number;
  state: (typeof leadStates)[number];
};
