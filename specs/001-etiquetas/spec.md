# Especificação 001 · Etiquetas de preço

**Situação** · Implementada para homologação. Falta validação em impressora física.

## Necessidade e limite

O dono de um mercado quer reaproveitar a arte da loja e imprimir preços do estoque. A equipe precisa de um lote com quantidades diferentes por produto. A leitura automática de texto em imagens, o controle direto de impressoras e os formatos proprietários de fabricantes ficam fora desta versão.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Produto ativo com 500 ml e preço de R$ 11,25 | O usuário informa 500 ml | O preço principal permanece R$ 11,25 e o auxiliar mostra R$ 22,50/L. |
| Modelo com arte própria | O titular salva, fecha e reabre o editor | O modelo reaparece na empresa de origem. |
| Duas empresas | O titular de outra empresa consulta os modelos | Nenhum modelo privado da primeira empresa aparece. |
| Produto sem GTIN ou SKU | O usuário imprime | O preço permanece e nenhuma barra fictícia é criada. |
| Arquivo com campos inválidos ou uma URL de imagem externa | O usuário importa | O editor rejeita o arquivo e preserva a prévia anterior. |

## Plano e evidência

- [x] Criar esquema validado e modelos iniciais.
- [x] Compor um lote com a mesma renderização na tela e no PDF.
- [x] Conferir exportação, reimportação, persistência e tamanhos no navegador.
- [ ] Validar em impressora de loja e ler a primeira etiqueta em um scanner físico.

A [decisão de persistência](../../docs/decisoes/0001-etiquetas-e-fiado.md) explica o armazenamento. O [roteiro de conferência](../../docs/etiquetas.md) orienta o teste de aceite.

## Implementação e evidência

- **Interface** · [Editor e lote](../../apps/web/src/features/labels/labels.tsx) e [arte](../../apps/web/src/features/labels/label-art.ts).
- **Servidor** · [Configuração da empresa](../../apps/api/src/modules/companies/configuration.service.ts) e [imagens privadas](../../apps/api/src/modules/workspace/images.service.ts).
- **Regras e contratos** · [Esquema de importação](../../packages/contracts/src/inventory/labels.ts) e [preço por medida, barras e paginação](../../packages/domain/src/inventory/labels.ts).
- **Testes relacionados** · [Validação dos modelos](../../tests/unit/labels.test.mjs) e [isolamento](../../tests/operations.mjs). Rode `npm run test:unit` e `npm run test:hml`.

[Voltar ao índice](../README.md)
