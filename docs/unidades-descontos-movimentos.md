# Lizzo · Unidades, descontos e movimentações

O titular configura a própria empresa. O suporte precisa de autorização temporária e dos escopos correspondentes. Os atalhos de cadastro também ficam em **Configurações → Funções do PDV**. Salve as alterações pendentes antes de abrir um cadastro.

## 1. Unidades de medida

1. Em **Estoque → Unidades**, consulte as 15 medidas padrão. Para criar uma medida, informe um nome e uma sigla, como **Bandeja** e **bdj**.
2. Marque **Permitir frações** apenas se a medida aceitar quantidades com até três casas decimais. Clique em **Adicionar unidade**.
3. Em **Estoque → Novo produto → Unidade de medida**, selecione a medida cadastrada. **Outra medida** mantém a possibilidade de digitar uma sigla avulsa. Para controlar o fracionamento, registre a unidade antes de cadastrar o produto.
4. Confira a quantidade na [entrada da mercadoria](entrada-estoque.md) e na venda. Se o produto é comprado e vendido por fardo, a quantidade 2 representa dois fardos. A conversão entre embalagens exige conferência manual.

A loja pode cadastrar 80 medidas adicionais. Não é possível repetir uma sigla, retirar uma unidade em uso ou alterar a regra de fração de produtos já vinculados. O estoque precisa estar zerado e sem vínculo com uma grade para trocar a medida do produto.

## 2. Promoções e ajustes

Em **Vendas → Promoções**, configure o nome, a compra inteira ou um produto, um percentual ou valor em reais e, opcionalmente, as datas inicial e final. As datas incluem os dois dias, pelo horário de Brasília. Use **Pausar** ou **Ativar** para controlar a disponibilidade. Cada empresa pode manter até 60 promoções. A remoção preserva o desconto já registrado nas vendas.

Para um funcionário, habilite **Registrar vendas** e **Aplicar descontos e ajustar preços** no perfil. O titular precisa manter **Descontos e promoções** habilitado. Uma conta comum com acesso apenas ao módulo de vendas não recebe o direito de ajustar preços automaticamente.

1. Em **Vendas → Frente de caixa**, inclua os itens. Para uma oferta com CPF, use **Informar CPF** ou **F4**. A validação local confere os dígitos. O servidor recebe apenas a confirmação do operador, sem consultar um cadastro de identidade. Não escreva o CPF no motivo do ajuste.
2. Abra **Aplicar desconto**. Escolha uma oferta ou informe um ajuste manual com motivo. As opções manuais são percentual, desconto em reais, novo total ou novo preço unitário de um produto daquela compra. O preço de tabela continua o mesmo.
3. Confira o subtotal, o desconto e o valor final. Uma promoção de 10% sobre R$ 17,50 reduz o pagamento a R$ 15,75. Para trocar ou remover a oferta, use **Editar desconto**.
4. Revise o pagamento e confira os detalhes da venda. O caixa, a comissão, o financeiro e o fiado usam o valor líquido. O [comprovante não fiscal](frente-caixa.md) mostra o desconto após a quitação. Uma venda fiada continua em aberto até a última parcela.

**Nova venda** também aceita descontos. Para ofertas que exigem CPF, use a frente de caixa. Aplica-se um ajuste por venda, sem acumulação. O valor fixo é descontado uma vez da base elegível. O preço unitário ajustado vale para toda a quantidade daquele produto. O ajuste deve reduzir o valor sem zerar a compra ou o produto selecionado.

## 3. Movimentação da empresa

Abra **Relatórios → Movimentação da empresa**, escolha o período e filtre por área, entrada ou saída e situação. Pesquise por descrição, operador, forma de pagamento ou documento. Clique em uma linha para ver o registro de origem. **Exportar CSV** baixa todas as linhas filtradas, inclusive das páginas seguintes, quando a exportação está habilitada.

| Área | O que entra no cálculo |
| --- | --- |
| Financeiro | Recebimentos, parcelas de fiado, despesas e estornos. Valores pendentes ficam em **A receber** e **A pagar**. O título vinculado e o pagamento da mesma venda contam uma vez. |
| Caixa | Fundo de abertura, suprimentos, sangrias, recebimentos e estornos em espécie registrados no caixa. O fechamento é uma conferência e fica fora da soma. |
| Estoque | Saldos iniciais, recebimentos, vendas, ajustes e devoluções. O valor representa o custo registrado em cada movimento. |

A variação é a diferença entre entradas e saídas realizadas no período filtrado. Uma venda em espécie pode gerar registros nas três áreas. Somar as três variações mistura dinheiro, faturamento recebido e custo de mercadorias. A consulta respeita os registros disponíveis no perfil. Períodos antigos dependem do histórico gravado na época.

## 4. Conferência técnica

- As [unidades](../packages/contracts/src/inventory/units.ts) e as [promoções](../packages/domain/src/sales/pricing.ts) usam a configuração JSON por empresa. Cada venda guarda os preços originais e o desconto efetivamente concedido. Esta alteração dispensa migração SQL.
- O [servidor](../apps/api/src/modules/workspace/operation.service.ts) confere o perfil e o vínculo dos produtos. A [operação de venda](../packages/domain/src/operations/transact.ts) recalcula a cobrança antes de persistir os movimentos. A mesma regra é usada nas duas telas.
- O [extrato](../packages/domain/src/reports/movements.ts) separa as áreas, usa a data de cada recebimento ou estorno e evita repetir títulos liquidados. O CSV usa ponto e vírgula e trata conteúdo que poderia ser interpretado como fórmula.
- Execute `npm run test:unit` para as regras de negócio. Após `npm run build`, use `npm run test:hml` para os fluxos completos com dados temporários. `npm run test:netlify` verifica a aplicação Next.js com PostgreSQL local isolado.
