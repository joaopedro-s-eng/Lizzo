# ADR 0001 · Persistência de etiquetas e baixas de fiado

**Estado** · Aceita para homologação em 27/12/2026.

## Contexto

A operação usa o mesmo código de negócio no ambiente local e no PostgreSQL. Cada empresa tem configuração, registros e mídia separados. Uma venda pendente pode receber diversos pagamentos. Uma baixa não deve repetir a saída de estoque.

## Decisão

Guardar o modelo de etiqueta na configuração validada da loja e a arte na área de mídia da mesma empresa. Usar os dados do produto durante a composição. As cópias são uma escolha da impressão.

Manter o total da venda em centavos e guardar o saldo no registro da venda. Enquanto houver saldo, deve existir um único título pendente com esse valor. Uma baixa parcial gera um lançamento pago e reduz o título aberto. A última baixa transforma esse título em pago. A operação usa o controle de revisão e a gravação em lote existentes.

## Alternativas consideradas

- Persistir o preço em cada modelo exigiria atualizar a arte a cada alteração de produto.
- Guardar apenas o saldo eliminaria a distinção entre dinheiro e outros meios no estorno.
- Criar tabelas específicas facilitaria relatórios em grande escala, com custo de migração e compatibilidade nos dois ambientes. Reavaliar com dados de volume e tempo de consulta.

## Consequências e reversão

Uma venda antiga sem saldo explícito usa o total se estiver pendente. Não há migração de dados para os dois recursos. Os testes devem provar conservação de valores, estorno único, isolamento e persistência do modelo.

Uma versão anterior pode ignorar as baixas parciais. Se for preciso reverter após recebimentos, interrompa novas baixas, reconcilie o saldo e os lançamentos por venda e valide a versão de retorno em uma cópia. Para suspender só as etiquetas, desative a função no Estoque. Excluir um modelo retira a referência à arte, sem apagar automaticamente o arquivo. A política de limpeza de mídias continua pendente.
