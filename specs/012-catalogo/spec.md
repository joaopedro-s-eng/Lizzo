# Especificação 012 · Leitor e consulta de produtos

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O operador identifica um produto pelo código de barras ou SKU e pode completar o cadastro com sugestões externas.

Nenhum catálogo cobre todos os itens. O preenchimento manual continua disponível. A câmera depende das permissões do navegador.

## Regras

A leitura preserva zeros e verifica o dígito do GTIN. A consulta a provedores acontece no servidor. A tela apresenta os dados para revisão antes de gravar.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um GTIN em formato UPC equivalente | Já existe um produto correspondente na loja | A busca local reconhece o produto. |
| Um código inválido ou duas correspondências ambíguas | O operador tenta incluir na cesta | A leitura não escolhe um item arbitrário. |
| Um provedor sem resposta ou com código divergente | Há outra fonte disponível | A busca tenta uma alternativa válida sem usar dados de outro produto. |

## Implementação e evidência

- **Interface** · [inventory/product-fields.tsx](../../apps/web/src/features/inventory/product-fields.tsx) · [inventory/barcode-camera.tsx](../../apps/web/src/features/inventory/barcode-camera.tsx)
- **Servidor** · [inventory/catalog.controller.ts](../../apps/api/src/modules/inventory/catalog.controller.ts)
- **Regras e contratos** · [inventory/gtin.ts](../../packages/domain/src/inventory/gtin.ts) · [catalog/product-catalog.ts](../../apps/api/src/infrastructure/catalog/product-catalog.ts)
- **Testes relacionados** · [tests/product-catalog.mjs](../../tests/product-catalog.mjs) · [unit/checkout.test.mjs](../../tests/unit/checkout.test.mjs)
- **Guia de referência** · [Leitor e consulta de produtos](../../docs/codigo-de-barras.md)

Execute `npm run test:unit` para conferir as regras. Os cenários acima também orientam a conferência manual.
