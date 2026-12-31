import type { Appearance } from "../companies/config";
import { layouts } from "../companies/layouts";

export const duties = {
  sell: "Registrar vendas",
  discount: "Aplicar descontos e ajustar preços",
  settle: "Receber vendas pendentes",
  void: "Estornar vendas",
  stockEdit: "Editar produtos",
  receive: "Receber mercadorias",
  move: "Ajustar estoque",
  variants: "Criar grades",
  financeEdit: "Alterar lançamentos financeiros",
  till: "Consultar caixa",
  open: "Abrir caixa",
  close: "Fechar caixa",
  withdraw: "Sangria",
  deposit: "Suprimento",
  exports: "Exportar CSV",
  records: "Alterar demais cadastros e pedidos",
} as const;

export type Seat = {
  id: string;
  name: string;
  code: string;
  role: string;
  active: boolean;
  modules: string[];
  rights: string[];
  layout?: keyof typeof layouts;
  appearance?: Appearance;
  employee?: string;
};

export type Register = {
  id: string;
  name: string;
  assigned: string;
  cashier?: string;
};

export const mainRegister: Register = {
  id: "main",
  name: "Caixa principal",
  assigned: "",
};

export type StaffLog = {
  id: string;
  at: number;
  by: string;
  code: string;
  operatorId: string;
  action: string;
  target: string;
  register?: string;
};
