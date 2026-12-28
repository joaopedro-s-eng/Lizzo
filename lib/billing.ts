export type Invoice = {
  period: string;
  reference: string;
  amount: number;
  state: "aberta" | "simulada" | "paga";
  created: number;
  paidAt?: number;
  url?: string;
};
export function confirmedPayment(
  payment: {
    status?: string;
    currency_id?: string;
    external_reference?: string;
    transaction_amount?: number;
    transaction_amount_refunded?: number;
  },
  invoice: Invoice,
) {
  return (
    payment.status === "approved" &&
    payment.currency_id === "BRL" &&
    payment.external_reference === invoice.reference &&
    typeof payment.transaction_amount === "number" &&
    Math.round(payment.transaction_amount * 100) === invoice.amount &&
    payment.transaction_amount_refunded === 0
  );
}
