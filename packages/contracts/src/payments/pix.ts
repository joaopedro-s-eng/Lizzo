export type PixOrder = { txid: string; amount: number; created: number };

export type PixState = {
  code: string;
  txid: string;
  amount: number;
  demo: boolean;
  bank: string;
  confirmed: boolean;
};
