export const scenarios = [
  {
    id: "copia",
    title: "Separação de empresas",
    instruction:
      "Duplique o modelo e abra a cópia. Confira se começou sem transações, clientes, imagens ou pessoas convidadas.",
  },
  {
    id: "config",
    title: "Ativação de módulos",
    instruction:
      "Crie um cadastro de teste. Desative o módulo, recarregue e confirme que ele desapareceu. Reative e confira se os dados voltaram.",
  },
  {
    id: "acesso",
    title: "Permissões e revogação",
    instruction:
      "Em um ensaio autorizado com duas identidades, confira a restrição por módulo. Revogue o convite aceito e confira se a segunda conta perdeu o acesso. A publicação privada atual só permite a conta titular.",
  },
  {
    id: "caixa",
    title: "Venda, pagamento e estorno",
    instruction:
      "Com Vendas e Financeiro ativos, registre uma venda fictícia pendente de R$ 10,00. Marque como paga e confira a entrada. Estorne e verifique se o saldo original foi recuperado.",
  },
  {
    id: "estoque",
    title: "Estoque e concorrência",
    instruction:
      "Abra duas abas com o mesmo produto de uma unidade. Tente concluir uma venda em cada uma. Apenas uma deve ser aceita. Atualize as abas e confira o saldo zero.",
  },
  {
    id: "rotina",
    title: "Rotina do segmento",
    instruction:
      "Valide um fluxo do negócio. Na barbearia, tente reservar o mesmo horário duas vezes. Na pizzaria, encaminhe um pedido à cozinha e à entrega. No mercado, confira o alerta de validade.",
  },
  {
    id: "relatorio",
    title: "Conferência do relatório",
    instruction:
      "Filtre o período das operações fictícias e exporte o CSV. Confira datas, valores, acentos e a ausência de lançamentos de outras empresas.",
  },
  {
    id: "recuperacao",
    title: "Restauração em ambiente isolado",
    instruction:
      "Em uma cópia de teste, restaure o banco e as imagens a partir de um backup. Confira contagens, acessos e saldos. Registre o tempo medido. Esta tela apenas documenta o resultado.",
  },
] as const;
export type CheckResult = "pendente" | "aprovado" | "falhou";
export type Review = {
  checkId: string;
  result: CheckResult;
  note: string;
  updated: number;
};
export type AuditEvent = {
  revision: number;
  action: string;
  module: string | null;
  created: number;
  role: string;
};
export type Evidence = { reviews: Review[]; events: AuditEvent[] };
