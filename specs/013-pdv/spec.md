# Especificação 013 · Frente de caixa e venda

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O operador autorizado monta a cesta por leitura, seleção ou inclusão manual. A API recalcula os itens antes de aceitar a venda.

A venda pode ter saldo pendente. A quitação depende do fluxo de pagamento. A impressão térmica é não fiscal.

## Regras

Preços são inteiros em centavos. A linha arredonda uma vez e a venda usa os preços atuais do estoque. O CPF opcional é validado localmente e a impressão recebe a máscara.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| O mesmo produto lido duas vezes | O operador revisa a cesta | A quantidade reflete as leituras sem ultrapassar o saldo. |
| Um preço alterado em outra sessão | O operador tenta salvar a cesta antiga | O servidor recusa o preço divergente e pede atualização. |
| Uma venda sem Cliente ou Estoque habilitados | O operador informa uma linha manual válida | O fluxo independente continua disponível. |
| Uma venda registrada em aberto | O caixa tenta imprimir a quitação | O comprovante de pagamento permanece indisponível. |

## Implementação e evidência

- **Interface** · [checkout/checkout.tsx](../../apps/web/src/features/checkout/checkout.tsx) · [checkout/basket.tsx](../../apps/web/src/features/checkout/basket.tsx) · [checkout/reader.tsx](../../apps/web/src/features/checkout/reader.tsx)
- **Servidor** · [workspace/operation.service.ts](../../apps/api/src/modules/workspace/operation.service.ts)
- **Regras e contratos** · [sales/cart.ts](../../packages/domain/src/sales/cart.ts) · [sales/sell.ts](../../packages/domain/src/sales/sell.ts)
- **Testes relacionados** · [unit/checkout.test.mjs](../../tests/unit/checkout.test.mjs) · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Frente de caixa e venda](../../docs/frente-caixa.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
