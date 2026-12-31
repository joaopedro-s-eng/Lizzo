export const statuses: Record<string, string[]> = {
  finance: ["Pendente", "Pago", "Cancelado"],
  delivery: [
    "A separar",
    "Em separação",
    "Em trânsito",
    "Entregue",
    "Cancelado",
  ],
  kitchen: ["Na fila", "Em preparo", "Pronto", "Retirado", "Cancelado"],
  calendar: ["Agendado", "Confirmado", "Concluído", "Cancelado"],
};

export const actions: Record<string, string> = {
  sales: "Nova venda",
  finance: "Novo lançamento",
  stock: "Novo produto",
  delivery: "Nova entrega",
  calendar: "Novo agendamento",
  kitchen: "Novo pedido",
  clients: "Novo cliente",
  suppliers: "Novo fornecedor",
  staff: "Novo profissional",
};

export const personKinds = ["clients", "suppliers", "staff"];

export const methods = [
  "Pix",
  "Cartão de crédito",
  "Cartão de débito",
  "Dinheiro",
  "Boleto",
  "Transferência",
];
