# Especificação 018 · Contas a pagar e a receber

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

A equipe financeira registra entradas e saídas, acompanha pendências e concilia os títulos vinculados a vendas.

O relatório é gerencial. O extrato do banco e os documentos fiscais são fontes externas.

## Regras

A direção de um lançamento determina se ele é entrada ou saída. O resumo financeiro considera valores pagos separadamente dos pendentes e exclui cancelamentos.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma saída pendente | A pessoa consulta o período | O valor aparece a pagar e ainda não reduz o saldo pago. |
| Um lançamento avulso pendente | O usuário marca como pago | O registro passa a compor os valores pagos na data da baixa. |
| Um título originado por venda | Alguém tenta contornar o pagamento pela troca direta de status | A operação é bloqueada e deve seguir pela venda. |
| Uma venda estornada | O relatório é atualizado | Os lançamentos vinculados deixam de compor os totais ativos. |

## Implementação e evidência

- **Interface** · [records/record-form.tsx](../../apps/web/src/features/records/record-form.tsx) · [reports/dashboard.tsx](../../apps/web/src/features/reports/dashboard.tsx)
- **Servidor** · [payments/payment-gate.service.ts](../../apps/api/src/modules/payments/payment-gate.service.ts)
- **Regras e contratos** · [finance/summary.ts](../../packages/domain/src/finance/summary.ts) · [records/status.ts](../../packages/domain/src/records/status.ts)
- **Testes relacionados** · [unit/reports.test.mjs](../../tests/unit/reports.test.mjs) · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Contas a pagar e a receber](../../docs/pdv-configuracoes.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
