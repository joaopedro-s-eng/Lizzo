# Lizzo · Etiquetas de preço

**Objetivo.** Montar etiquetas com os dados do estoque da empresa, conferir a arte e imprimir um lote. A impressão não movimenta produtos nem gera documentos fiscais.

## 1. Acesso e preparação

| Perfil ou situação | Ação disponível |
| --- | --- |
| Dono da empresa | Ativar **Configurações → Funções → Etiquetas**, salvar modelos da loja e excluí-los. |
| Equipe com Estoque | Usar os modelos, ajustar a prévia, importar, exportar e imprimir no navegador. A edição local não altera o modelo compartilhado. |
| Fundador | Usar ambientes internos. Em empresa cliente, respeitar a autorização temporária e os limites de configuração e envio de imagens. |

Abra **Estoque → Etiquetas** ou os detalhes de um produto ativo e escolha **Gerar etiquetas**. Confira o preço no estoque antes de imprimir. Um preço de venda zerado bloqueia o lote.

## 2. Criar e imprimir

1. Selecione Gôndola (100 × 35 mm), Compacta (60 × 40 mm), Destaque (90 × 55 mm) ou um modelo da loja.
2. Em **Produtos**, procure por nome, SKU ou código de barras. Clique no produto para substituir o item em revisão. Use **+** para incluir outro produto. Selecione cada linha do lote para definir suas cópias. O limite é 200 etiquetas por impressão.
3. Para mostrar o preço por litro ou quilo, informe o conteúdo líquido e a medida. Uma embalagem de 500 ml por R$ 11,25 resulta em R$ 22,50/L. O sistema não deduz esse valor pelo nome. Deixe o conteúdo vazio para omitir a informação.
4. Em **Editar modelo**, ajuste nome, dimensões em milímetros, cores e fonte. Selecione um campo para mover, redimensionar, ocultar ou cobrir o fundo na área dele. O preço permanece visível. Confira nomes longos e barras na prévia.
5. Para criar uma cópia, informe um nome novo e use **Salvar como novo**. Para atualizar um modelo da empresa, mantenha o nome e use **Atualizar modelo**. A loja pode guardar até 20 modelos, além dos três padrões.
6. Escolha **A4** ou **Bobina**. O A4 tem margem interna de 4 mm e intervalo de 2 mm. A bobina usa uma página por etiqueta. Em **Imprimir**, permita a janela, selecione a impressora ou Salvar como PDF, indique o papel correto, escala 100%, margens externas zero e cabeçalhos desativados. Confira a primeira unidade com régua e leitor.

## 3. Importar um modelo existente

| Arquivo | Resultado |
| --- | --- |
| JSON gerado em **Exportar modelo** | Restaura dimensões, campos, cores e arte incorporada. A lista de produtos e as quantidades ficam de fora. |
| PNG, JPEG ou WebP de até 4 MB | Usa a imagem como fundo. Confira as proporções e ajuste as medidas. |
| PDF de até 4 MB | Requer uma única página, recortada para uma etiqueta. Lê o tamanho da página e rasteriza a arte. Largura de 30 a 190 mm e altura de 20 a 140 mm. |

Use preferencialmente uma arte limpa. Texto, preço e barras existentes em imagens e PDFs permanecem fixos. Para esconder um valor antigo, posicione o campo novo sobre ele e marque **Cobrir fundo do campo**. Se sobrar uma segunda informação legível, remova o fundo e corrija o arquivo antes de imprimir. Um PDF com várias etiquetas precisa ser recortado antes da importação.

## 4. Falhas e conferência

- **Sem barras.** O editor usa GTIN válido (8, 12, 13 ou 14 dígitos) e, na ausência dele, SKU em Code 128. O SKU deve ter de 1 a 40 caracteres ASCII imprimíveis. Códigos ambíguos entre itens ativos são omitidos. Confira a identificação no cadastro e a leitura no PDV.
- **Modelo ausente em outra loja.** Os modelos salvos pertencem à empresa atual. Para usar uma arte autorizada em outra empresa, exporte o JSON e importe na empresa correta. Revise imagens e textos livres antes de compartilhar.
- **Impressão cortada.** Confira o tamanho aceito pela impressora, margens físicas e escala do driver. Em impressora térmica monocromática, prefira papel branco e texto preto. Para reproduzir amarelo em equipamento monocromático, use papel colorido apropriado.
- **Falha ao salvar.** Confira o limite de modelos, a permissão para configurar e a versão da empresa. Atualize a tela se outra pessoa tiver alterado o cadastro.

## 5. Implementação e homologação

O [editor](../apps/web/src/features/labels/labels.tsx) usa o [esquema validado](../packages/contracts/src/inventory/labels.ts) e o [mesmo desenho](../apps/web/src/features/labels/label-art.ts) na prévia e na impressão. O modelo é armazenado em `config.labelTemplates`. Ao salvar, a imagem é convertida em JPEG e armazenada na área privada da empresa. Arquivos importados não podem apontar para URLs externas ou IDs de mídia de outra loja. A impressão usa o navegador e dispensa uma tabela adicional.

| Caso | Procedimento | Resultado esperado |
| --- | --- | --- |
| A | Imprimir 15 unidades do padrão Gôndola em A4. | Duas páginas com 14 e 1. |
| B | Imprimir uma etiqueta em bobina e importar o PDF resultante. | Uma página individual, prévia com a arte e medidas aproximadas do modelo. |
| C | Exportar JSON, importar e alterar o campo Produto. | Texto reposicionável e preço do item selecionado. |
| D | Trocar de empresa, testar um JSON inválido e tentar 201 cópias. | Sem modelos cruzados, importação recusada e impressão bloqueada. |
| E | Confirmar saldo e preço do estoque após a impressão. | Nenhum movimento ou alteração do cadastro. |
