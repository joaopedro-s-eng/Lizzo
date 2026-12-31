import type { Entry } from "@lizzo/contracts/records/entry";
import { emptyRecord } from "@lizzo/domain/records/entry";
import { today, shift } from "@lizzo/domain/format/dates";
import { methods } from "@lizzo/contracts/records/options";

export function demoRecords() {
  const rows: Entry[] = [];
  const now = today();
  const add = (kind: string, name: string, patch: Partial<Entry> = {}) => {
    const row = { ...emptyRecord(kind, name, now), ...patch };
    rows.push(row);
    return row;
  };
  const clients = [
    "Mariana Alves",
    "Felipe Costa",
    "Carolina Lima",
    "Rafael Torres",
    "Ana Santos",
    "Bruno Martins",
  ].map((name, i) =>
    add("clients", name, {
      email: "cliente" + i + "@example.test",
      category: i === 2 ? "Empresa" : "Pessoa física",
    }),
  );
  const suppliers = [
    "Grãos da Serra",
    "Distribuidora Central",
    "Fazenda Horizonte",
    "Higiene Sul",
  ].map((n) => add("suppliers", n, { category: "Fornecedor" }));
  const team = ["Camila Rocha", "Daniel Fonseca", "Larissa Reis"].map((n, i) =>
    add("staff", n, {
      category: i === 0 ? "Gerência" : "Atendimento",
      rate: i ? 3 : 0,
    }),
  );
  const products = [
    ["coffee", "Café torrado 500 g", "Mercearia", 2890, 1850, 34, 10, 0],
    ["rice", "Arroz agulhinha 5 kg", "Mercearia", 3140, 2320, 8, 10, 0],
    ["milk", "Leite integral 1 L", "Laticínios", 659, 490, 46, 15, 2],
    ["apple", "Maçã gala", "Hortifrúti", 990, 560, 12, 5, 2],
    ["bread", "Pão artesanal", "Padaria", 1590, 790, 7, 10, 1],
    ["soap", "Sabonete líquido 300 ml", "Higiene", 1780, 1050, 33, 8, 3],
  ] as const;
  products.forEach(
    ([image, name, category, amount, cost, quantity, min, supplier], index) => {
      const row = add("stock", name, {
        sku: "PRD-00" + (index + 1),
        category,
        amount,
        cost,
        quantity,
        min,
        photo: "/catalog/" + image + ".webp",
        supplier: suppliers[supplier].id,
        unit: index === 3 ? "kg" : "un",
        expiry: shift(now, [120, 230, 25, 6, 2, 180][index]),
        lot: "LT-24" + index,
      });
      add("moves", name, {
        product: row.id,
        direction: "Entrada",
        date: shift(now, -1),
        quantity,
        category: "Saldo inicial",
        amount: quantity * cost,
      });
    },
  );
  // Each day is a small set of illustrative point-of-sale totals.
  const income = [
    93, 104, 89, 125, 116, 158, 141, 126, 138, 121, 106, 93, 115, 134, 150, 137,
    146, 169, 185, 154, 142, 126, 153, 137, 147, 174, 187, 173, 206, 215,
  ];
  const expense = [
    39, 53, 47, 66, 62, 77, 57, 47, 59, 57, 67, 50, 52, 63, 78, 71, 62, 86, 82,
    73, 65, 49, 59, 55, 65, 86, 78, 85, 65, 73,
  ];
  const categories = [
    "Mercearia",
    "Laticínios",
    "Hortifrúti",
    "Padaria",
    "Higiene",
  ];
  const descriptions = [
    "Venda no balcão",
    "Venda pelo WhatsApp",
    "Pedido para retirada",
    "Venda no caixa",
    "Pedido com entrega",
  ];
  const bills = [
    "Compra de mercadorias",
    "Reposição de estoque",
    "Frete de mercadorias",
    "Material de limpeza",
    "Serviços de manutenção",
  ];
  const at = (day: string, hour: number) =>
    Date.parse(day + "T00:00:00-03:00") + hour * 3600000;
  for (let n = 0; n < 60; n++) {
    const date = shift(now, n - 59),
      multiple = n < 30 ? 0.89 : 1;
    const base = income[n % 30] * 1050 * multiple;
    const count =
      n % 7 === 1 ? 1 : n % 4 === 2 ? 3 : n >= 30 && n % 5 === 0 ? 3 : 2;
    const order = Math.round(base) + n * 17;
    const mix = [0, 1, 0, 2, 3, 0, 1, 2, 4, 0, 3, 1, 2, 0, 4];
    let remainder = order;
    for (let i = 0; i < count; i++) {
      const category = categories[mix[(n * 2 + i) % mix.length]];
      const price =
        i === count - 1
          ? remainder
          : Math.round(order * (count === 2 ? 0.59 : i ? 0.31 : 0.45));
      remainder -= price;
      const sale = add("sales", "Venda #" + (1018 + n * 3 + i), {
        category,
        amount: price,
        created: at(date, 9 + 4 * i),
        date,
        customer: clients[(n + i) % 6].id,
        employee: team[(1 + i) % 3].id,
        method: methods[(n + i) % 4],
        status: "Pago",
        lines: [
          {
            name: descriptions[(n + i) % 5],
            product: "",
            category,
            price,
            quantity: 1,
          },
        ],
      });
      add("finance", sale.name, {
        date,
        created: sale.created,
        amount: price,
        category: "Vendas",
        sale: sale.id,
        direction: "Entrada",
        status: "Pago",
        method: sale.method,
        due: date,
        customer: sale.customer,
      });
    }
    add("finance", bills[n % 5], {
      category: n % 3 === 0 ? "Operacional" : "Fornecedores",
      status: "Pago",
      direction: "Saída",
      amount: Math.round(expense[n % 30] * (n < 30 ? 1150 : 960)) + 289,
      date,
      due: date,
      method: methods[n % 6],
      created: at(date, 14),
    });
  }
  for (const [i, name] of [
    "Aluguel da loja",
    "Distribuidora Central",
    "Venda a prazo",
    "Conta de energia",
  ].entries()) {
    add("finance", name, {
      amount: [320000, 118540, 75820, 53029][i],
      status: "Pendente",
      category: ["Aluguel", "Fornecedores", "Vendas", "Serviços"][i],
      due: shift(now, i * 2 - 1),
      date: shift(now, -i),
      direction: i === 2 ? "Entrada" : "Saída",
      created: at(shift(now, -i), 11),
      method: "Boleto",
    });
  }
  for (const [i, client] of clients.slice(0, 4).entries()) {
    add("delivery", "Pedido #" + (308 - i), {
      customer: client.id,
      address: [
        "Rua das Flores, 123",
        "Av. Central, 815",
        "Praça do Sol, 12",
        "Rua do Lago, 51",
      ][i],
      driver: i > 0 ? "Daniel" : "",
      category: "Entrega",
      date: now,
      status: ["A separar", "Em separação", "Em trânsito", "Entregue"][i],
    });
  }
  return rows;
}
