# Especificação 010 · Estoque, entradas e grades

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

A loja registra produtos, recebe mercadoria e controla o saldo de cada variação. O operador precisa de acesso ao estoque e à função solicitada.

O XML auxilia o lançamento. A emissão ou validação fiscal oficial exige integração própria.

## Regras

O XML de NF-e é lido localmente. A API valida os itens revisados. O produto original e as variações mantêm saldos separados. Quantidades usam até três casas decimais.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um documento com dois itens e uma linha inválida | O operador confirma a entrada | Nenhuma linha altera o saldo. |
| Um documento já recebido | O operador reenvia os dados como nova entrada | O sistema bloqueia a duplicidade na loja. |
| Um produto com duas variações | Uma delas é vendida e depois estornada | Só essa combinação perde e recupera saldo. |
| Duas abas disputam o último item | Ambas tentam vender na mesma revisão | Somente a primeira gravação é aceita. |

## Implementação e evidência

- **Interface** · [inventory/receive.tsx](../../apps/web/src/features/inventory/receive.tsx) · [inventory/variants.tsx](../../apps/web/src/features/inventory/variants.tsx)
- **Servidor** · [workspace/operation.service.ts](../../apps/api/src/modules/workspace/operation.service.ts)
- **Regras e contratos** · [inventory/movements.ts](../../packages/domain/src/inventory/movements.ts) · [inventory/variants.ts](../../packages/domain/src/inventory/variants.ts) · [operations/transaction.ts](../../packages/domain/src/operations/transaction.ts)
- **Testes relacionados** · [unit/inventory.test.mjs](../../tests/unit/inventory.test.mjs) · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Estoque, entradas e grades](../../docs/entrada-estoque.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
