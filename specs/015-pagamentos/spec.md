# Especificação 015 · Recebimento, Pix e comprovante

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O operador confirma recebimentos da loja. O sistema mantém o estado pendente enquanto falta evidência de pagamento.

O simulador local não confirma crédito bancário real. Integração com banco, conciliação de pedidos abandonados e emissão fiscal exigem trabalho separado.

## Regras

O pedido Pix vincula loja, operador, conta e operação. Gerar um QR não baixa uma venda. Em dinheiro o operador informa o recebido. Nos demais meios manuais, confirma o pagamento e informa a referência.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um Pix gerado e sem crédito compatível | O caixa tenta concluir | O fluxo devolve a cobrança pendente sem persistir a venda como paga. |
| Um crédito com valor ou destino divergente | A aplicação consulta a confirmação | A operação não recebe quitação. |
| Dinheiro abaixo do valor devido | O operador confirma | A venda paga é recusada. |
| Um pagamento aceito | O operador imprime | A aplicação gera o comprovante não fiscal. O mesmo recebimento não pode ser aplicado duas vezes. |

## Implementação e evidência

- **Interface** · [checkout/payment-gate.tsx](../../apps/web/src/features/checkout/payment-gate.tsx) · [checkout/receipt-step.tsx](../../apps/web/src/features/checkout/receipt-step.tsx)
- **Servidor** · [payments/payment-gate.service.ts](../../apps/api/src/modules/payments/payment-gate.service.ts) · [workspace/revision.query.ts](../../apps/api/src/modules/workspace/revision.query.ts)
- **Regras e contratos** · [payments/pix.ts](../../packages/domain/src/payments/pix.ts) · [sales/receipts.ts](../../packages/domain/src/sales/receipts.ts)
- **Testes relacionados** · [unit/payments.test.mjs](../../tests/unit/payments.test.mjs) · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Recebimento, Pix e comprovante](../../docs/frente-caixa.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
