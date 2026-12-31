# Especificação 014 · Descontos e promoções

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O dono configura promoções. O operador com direito de venda e desconto pode aplicá-las ou conceder um ajuste manual permitido.

A cotação da interface é uma prévia. A confirmação é validada novamente com as permissões da sessão.

## Regras

O servidor reavalia prazo, produto elegível, autorização e valor líquido. A confirmação de CPF é um indicador. O documento completo não integra o desconto.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma promoção limitada a um item | O item não pertence à cesta | A cotação é recusada. |
| Uma promoção com datas de início e fim | A venda ocorre no último dia | A regra continua elegível nesse dia. |
| Um ajuste manual sem motivo ou com valor final zero | O operador confirma | O servidor rejeita o ajuste. |
| Um desconto válido em uma venda | A operação é gravada | Cobrança, caixa e comissão usam o valor líquido. |

## Implementação e evidência

- **Interface** · [sales/promotion-settings.tsx](../../apps/web/src/features/sales/promotion-settings.tsx) · [checkout/sale-discount.tsx](../../apps/web/src/features/checkout/sale-discount.tsx)
- **Servidor** · [workspace/operation.service.ts](../../apps/api/src/modules/workspace/operation.service.ts)
- **Regras e contratos** · [sales/pricing.ts](../../packages/domain/src/sales/pricing.ts) · [sales/pricing.ts](../../packages/contracts/src/sales/pricing.ts)
- **Testes relacionados** · [unit/discounts.test.mjs](../../tests/unit/discounts.test.mjs)
- **Guia de referência** · [Descontos e promoções](../../docs/unidades-descontos-movimentos.md)

Execute `npm run test:unit` para conferir as regras. Os cenários acima também orientam a conferência manual.
