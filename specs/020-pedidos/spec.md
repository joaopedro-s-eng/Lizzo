# Especificação 020 · Cozinha e logística

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

A loja cria pedidos de preparo e entregas, avulsos ou ligados a uma venda, de acordo com os módulos permitidos.

Rastreamento por GPS e integrações com entregadores externos ficam fora deste fluxo.

## Regras

Cozinha e Logística têm conjuntos próprios de situações. Um pedido vinculado acompanha o estorno da venda. As ações de suporte verificam também o escopo dos registros derivados.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma venda com preparo e entrega habilitados | O operador solicita os dois serviços | Cada registro guarda o vínculo com a mesma venda. |
| Uma entrega | É solicitada uma situação exclusiva da cozinha | A API recusa o estado inválido. |
| Uma venda vinculada a um pedido | O estorno é aceito | O pedido é cancelado e não pode prosseguir pela atualização do pedido original. |
| Um módulo necessário ao estorno está desativado | O operador tenta estornar | O servidor exige reativá-lo para desfazer o conjunto de forma consistente. |

## Implementação e evidência

- **Interface** · [records/service-fields.tsx](../../apps/web/src/features/records/service-fields.tsx) · [records/record-details.tsx](../../apps/web/src/features/records/record-details.tsx)
- **Servidor** · [workspace/operation.service.ts](../../apps/api/src/modules/workspace/operation.service.ts)
- **Regras e contratos** · [sales/sell.ts](../../packages/domain/src/sales/sell.ts) · [sales/void.ts](../../packages/domain/src/sales/void.ts) · [records/options.ts](../../packages/contracts/src/records/options.ts)
- **Testes relacionados** · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Cozinha e logística](../../docs/pdv-configuracoes.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
