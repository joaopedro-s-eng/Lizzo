import type { Discount } from "../sales/pricing";

export type ItemLine = {
  unit?: string;
  product: string;
  name: string;
  quantity: number;
  price: number;
  category: string;
};

export const catalogSources = {
  cosmos: "Bluesoft Cosmos",
  upcitemdb: "UPCitemdb",
  openfoodfacts: "Open Food Facts",
  openbeautyfacts: "Open Beauty Facts",
  openpetfoodfacts: "Open Pet Food Facts",
  openproductsfacts: "Open Products Facts",
} as const;

export type Collection = {
  at: number;
  amount: number;
  method: string;
  actor: string;
  reference?: string;
  cashReceived?: number;
  simulated?: boolean;
  registerId?: string;
  shiftId?: string;
};

export type Entry = {
  discount?: Discount;
  seller?: string;
  buyer?: string;
  collections?: Collection[];
  shiftTotals?: Record<string, number>;
  checkoutRequest?: string;
  cashReceived?: number;
  registerId?: string;
  registerName?: string;
  cashier?: string;
  operatorId?: string;
  updatedBy?: string;
  shiftId?: string;
  parentId?: string;
  variant?: string;
  expected?: number;
  documentNo?: string;
  updatedAt?: number;
  operator?: string;
  id: string;
  kind: string;
  name: string;
  date: string;
  created: number;
  status: string;
  amount: number;
  category: string;
  notes?: string;
  contact?: string;
  phone?: string;
  email?: string;
  address?: string;
  product?: string;
  sku?: string;
  gtin?: string;
  brand?: string;
  catalogSource?: keyof typeof catalogSources;
  cost?: number;
  quantity?: number;
  min?: number;
  unit?: string;
  photo?: string;
  lot?: string;
  expiry?: string;
  supplier?: string;
  customer?: string;
  employee?: string;
  rate?: number;
  bonus?: number;
  lines?: ItemLine[];
  sale?: string;
  time?: string;
  duration?: number;
  due?: string;
  method?: string;
  credit?: boolean;
  remaining?: number;
  receivedAt?: number;
  receivedBy?: string;
  direction?: string;
  custom?: Record<string, string>;
  driver?: string;
};
