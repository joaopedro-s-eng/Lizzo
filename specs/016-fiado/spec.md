# Especificação 016 · Fiado, baixa parcial e estorno

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O comércio concede crédito a um cliente identificado e acompanha o valor devido sem duplicar a venda ou a saída de mercadoria.

Os registros de estorno documentam a operação da loja. Reembolso bancário automático não faz parte deste fluxo.

## Regras

Para fiado aberto, a soma das parcelas pagas e do único título pendente deve coincidir com o total líquido original. A baixa exige autorização no Financeiro.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma venda fiado sem cliente ou com vencimento passado | O operador salva | A venda é recusada. |
| Uma dívida de R$ 100 | O cliente paga R$ 30 | O sistema registra R$ 30 pagos e um título de R$ 70. O estoque não muda novamente. |
| Uma dívida parcial | O cliente paga o saldo em outro meio | A venda fica paga e a quitação é liberada. |
| Uma venda parcialmente recebida | O operador estorna | A mercadoria retorna e apenas a parte recebida em espécie gera saída física no caixa. |

## Implementação e evidência

- **Interface** · [sales/credit-desk.tsx](../../apps/web/src/features/sales/credit-desk.tsx) · [records/record-details.tsx](../../apps/web/src/features/records/record-details.tsx)
- **Servidor** · [workspace/operation.service.ts](../../apps/api/src/modules/workspace/operation.service.ts)
- **Regras e contratos** · [sales/settlement.ts](../../packages/domain/src/sales/settlement.ts) · [sales/void.ts](../../packages/domain/src/sales/void.ts) · [finance/cash-movements.ts](../../packages/domain/src/finance/cash-movements.ts)
- **Testes relacionados** · [unit/credit.test.mjs](../../tests/unit/credit.test.mjs) · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Fiado, baixa parcial e estorno](../../docs/pdv-configuracoes.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
