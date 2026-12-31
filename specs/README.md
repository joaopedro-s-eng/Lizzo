# Especificações do Lizzo

Cada pasta descreve uma entrega observável. Comece pela tarefa de quem usa o sistema, confira os critérios de aceitação e abra os arquivos vinculados. As integrações em homologação podem usar respostas simuladas. As limitações de cada fluxo ficam explícitas na respectiva especificação.

[Arquitetura](../ARCHITECTURE.md) · [Modelo de especificação](MODELO.md) · [Decisões de arquitetura](../docs/decisoes/README.md) · [Roteiro de homologação](../docs/homologacao.md)

## Produtos e impressão

| ID | Fluxo | Ponto de atenção |
| --- | --- | --- |
| 001 | [Etiquetas de preço](001-etiquetas/spec.md) | Arte por empresa, impressão e leitura física. |

## Identidade e acesso

| ID | Fluxo | Ponto de atenção |
| --- | --- | --- |
| 002 | [Conta, sessão e recuperação](002-acesso/spec.md) | Sessão, senha inicial e link de uso único. |
| 003 | [Login e vínculo com Google](003-google/spec.md) | Identidade verificada e associação explícita. |
| 004 | [Fundadores e diretório](004-fundadores/spec.md) | Permissão de plataforma e primeiro acesso. |
| 005 | [Isolamento e suporte temporário](005-empresas/spec.md) | Vínculos, escopo do suporte e revogação. |

## Equipe, produto e contratação

| ID | Fluxo | Ponto de atenção |
| --- | --- | --- |
| 006 | [Equipe e perfis de operação](006-equipe/spec.md) | Operadores e permissões por caixa. |
| 007 | [Módulos, aparência e cadastros personalizados](007-personalizacao/spec.md) | Acesso após desativar e reativar um módulo. |
| 008 | [Contratação e assinatura do SaaS](008-comercial/spec.md) | Plano simulado e cobrança da plataforma. |

## Cadastros e estoque

| ID | Fluxo | Ponto de atenção |
| --- | --- | --- |
| 009 | [Clientes, fornecedores e comissões](009-cadastros/spec.md) | Referências, autoria e comissão. |
| 010 | [Estoque, entradas e grades](010-estoque/spec.md) | Lote atômico, saldo por variação e concorrência. |
| 011 | [Unidades e fracionamento](011-unidades/spec.md) | Frações e medidas em uso. |
| 012 | [Leitor e consulta de produtos](012-catalogo/spec.md) | GTIN, correspondências ambíguas e provedores. |

## Vendas e financeiro

| ID | Fluxo | Ponto de atenção |
| --- | --- | --- |
| 013 | [Frente de caixa e venda](013-pdv/spec.md) | Cesta, preço vigente e CPF opcional. |
| 014 | [Descontos e promoções](014-descontos/spec.md) | Vigência, elegibilidade e valor líquido. |
| 015 | [Recebimento, Pix e comprovante](015-pagamentos/spec.md) | QR, confirmação e impressão não fiscal. |
| 016 | [Fiado, baixa parcial e estorno](016-fiado/spec.md) | Título aberto e quitação parcial. |
| 017 | [Abertura, caixa e fechamento](017-caixa/spec.md) | Saldo físico por caixa e turno. |
| 018 | [Contas a pagar e a receber](018-financeiro/spec.md) | Origem dos títulos e apuração por data. |

## Operação e relatórios

| ID | Fluxo | Ponto de atenção |
| --- | --- | --- |
| 019 | [Agenda e conflitos de horário](019-agenda/spec.md) | Conflito por profissional e horário. |
| 020 | [Cozinha e logística](020-pedidos/spec.md) | Pedidos vinculados e estornos. |
| 021 | [Indicadores, extrato e exportação](021-relatorios/spec.md) | Datas dos eventos e exportação CSV. |

## Relacionamento e dados

| ID | Fluxo | Ponto de atenção |
| --- | --- | --- |
| 022 | [Atendimento, anexos e avaliação](022-atendimento/spec.md) | Encerramento, privacidade e nota única. |
| 023 | [Canal de WhatsApp da plataforma](023-whatsapp/spec.md) | Assinatura de origem e duplicidade. |
| 024 | [Migração de cadastros e Firebird](024-transferencia/spec.md) | Conversor local, mapeamento e limites do lote. |
| 025 | [Modelos internos e homologação](025-homologacao/spec.md) | Evidências restritas aos modelos internos. |

## Serviços opcionais

| ID | Fluxo | Ponto de atenção |
| --- | --- | --- |
| 026 | [Firebird no painel do titular](026-firebird-web/spec.md) | Conversão hospedada, autorização por arquivo e ativação gradual. [Plano](026-firebird-web/plan.md) · [Tarefas](026-firebird-web/tasks.md) |

## Como manter o catálogo

1. Para um fluxo existente, edite a especificação correspondente. Para outro fluxo, use o [processo do Spec Kit](../CONTRIBUTING.md) e inclua o link aqui.
2. Descreva a ação que deve funcionar, uma recusa e o efeito nos dados. Identifique quem pode executá-la e qual empresa será afetada.
3. Diferencie comportamento entregue, verificação manual, dependência externa e proposta futura. Marque apenas evidências observadas.
4. Ligue a tela, o serviço, o contrato ou regra e o teste mais próximo. Execute `npm run test:docs` para localizar referências quebradas.

## Fora do catálogo entregue

Emissão fiscal, automações por IA, autenticação em dois fatores e uma política RLS por empresa continuam como decisões ou entregas futuras. A presença de uma tela, um botão ou um campo reservado no esquema não comprova que a integração esteja operacional. Consulte as [pendências](../README.md#próximos-passos).
