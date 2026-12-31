# Especificação 021 · Indicadores, extrato e exportação

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

A loja consulta os indicadores e os movimentos do período, respeitando os registros que o operador pode visualizar.

Conferir os filtros e as datas antes de comparar a venda com o extrato bancário. O fluxo não envia relatórios por e-mail automaticamente.

## Regras

O resumo distingue venda, recebimento, saída, estorno e movimento físico. As datas dos eventos usam o calendário de São Paulo. A exportação usa os dados disponíveis à sessão.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma compra fiado parcialmente paga | O dono consulta o extrato | O saldo em aberto e a parcela recebida aparecem com significados distintos. |
| Um pagamento em dinheiro com registro de caixa | O período inclui ambos os eventos | A conferência do caixa não duplica o recebimento no total financeiro. |
| Um texto começando por sinal de fórmula | O usuário exporta CSV | O campo é protegido para a abertura em planilha e as aspas são escapadas. |
| Um operador sem o módulo de origem | O painel carrega | A resposta operacional omite os registros fora do seu escopo. |

## Implementação e evidência

- **Interface** · [reports/dashboard.tsx](../../apps/web/src/features/reports/dashboard.tsx) · [reports/movement-report.tsx](../../apps/web/src/features/reports/movement-report.tsx)
- **Servidor** · [workspace/session.query.ts](../../apps/api/src/modules/workspace/session.query.ts)
- **Regras e contratos** · [reports/movements.ts](../../packages/domain/src/reports/movements.ts) · [reports/csv.ts](../../packages/domain/src/reports/csv.ts)
- **Testes relacionados** · [unit/reports.test.mjs](../../tests/unit/reports.test.mjs)
- **Guia de referência** · [Indicadores, extrato e exportação](../../docs/unidades-descontos-movimentos.md)

Execute `npm run test:unit` para conferir as regras. Os cenários acima também orientam a conferência manual.
