# Lizzo · Frente de caixa

**Objetivo.** Registrar uma venda em etapas, com leitura de produtos, conferência dos itens, pagamento e comprovante não fiscal. A opção **Nova venda** continua disponível para o formulário compacto, inclusive pedidos para entrega e cozinha.

## 1. Acesso e configuração

O titular pode ativar **Configurações → Funções do PDV → Frente de caixa · Vendas**. A função vem habilitada quando Vendas está disponível. O operador precisa de acesso a Vendas e do direito de vender. O acesso a produtos, clientes, vendedores e caixas depende das permissões da conta. Desabilitar a frente de caixa preserva as vendas existentes.

| De onde abrir | Ação e efeito |
| --- | --- |
| Visão geral, no painel de atalhos, ou Vendas | **Frente de caixa** inicia uma compra vazia. |
| Caixa | **Frente de caixa** usa o caixa selecionado. |
| Estoque → detalhes de um produto ativo com saldo | **Vender no caixa** inclui o produto. Confira a quantidade, principalmente em vendas por peso. |
| Clientes → detalhes de um cliente ativo | **Venda para este cliente** deixa o cliente selecionado no pagamento. |

## 2. Passo a passo

1. **Início.** Com controle de caixa e Financeiro habilitados, selecione um caixa atribuído e aberto. Se o turno estiver fechado, quem possui permissão de abertura pode informar o fundo inicial em reais e clicar em **Abrir caixa**. O botão de fechar a janela sai da venda. O fechamento do turno continua em **Caixa**.
2. **Informar CPF.** Esta etapa é opcional. A validação local confere os dígitos verificadores. Ela não consulta um cadastro oficial, identifica o titular nem emite nota. O valor completo fica no campo durante o preenchimento e não entra na requisição de venda. Só os dois dígitos finais aparecem no comprovante. Escolha **Continuar sem CPF** para removê-los.
3. **Efetuar compra.** Leia o código com um leitor que envia Enter, digite o SKU ou GTIN ou pesquise por nome e clique no item. A câmera depende da função de leitura, de navegador compatível e de permissão. Códigos ambíguos exigem escolha manual. **Hortifrúti** filtra categorias com termos como frutas, legumes, verduras, hortifrúti e FLV. **Avulso** inclui um item sem vínculo com o estoque.
4. **Forma de pagamento.** Revise a cesta e clique em **Finalizar compra**. Escolher um meio de pagamento ainda não registra a venda.
5. **Pagamento.** Confira o cliente e o vendedor, se disponíveis. Para dinheiro, informe o valor recebido ou use **Valor exato**. O troco é a diferença entre recebido e total. Para fiado, escolha cliente e vencimento de hoje em diante. Só depois clique em **Confirmar venda** ou **Confirmar fiado**. Pix, cartões, boleto e transferência exigem conferência externa do recebimento. Não há cobrança bancária automática.
6. **Finalização.** Confira o número da venda, o total e o troco ou vencimento. **Imprimir comprovante** usa uma janela do navegador. **Nova compra** limpa a cesta, o cliente, o CPF e o pagamento, mantendo o caixa selecionado. A impressão desta tela é não fiscal.

Se o caixa já estiver aberto, a tela começa na compra. Retorne a **Início** para trocar de caixa. Durante a compra, **F2** leva ao leitor, **F4** abre o CPF e **F8** abre as formas de pagamento. O sistema pede confirmação para sair com itens na cesta. O rascunho fica apenas na janela atual.

## 3. Regras e efeitos

- Cada nova leitura do mesmo produto soma quantidade na respectiva linha. A cesta aceita até 80 linhas. Quantidades em `un` são inteiras. Para kg, use até três casas decimais. O preço vem do cadastro e o total é arredondado em centavos por linha.
- A API confere permissões, revisão da empresa, caixa, produtos, preço, saldo e pagamento. Em dinheiro, recusa valor insuficiente e lança só a parcela que fica no caixa. Uma segunda tentativa com o mesmo identificador recupera a venda já registrada. Se a conexão cair e a tela for fechada, confira o histórico antes de iniciar outra compra.
- A confirmação usa a mesma transação de **Nova venda**. Produtos baixam seus próprios saldos, incluindo as [variações](revisao-grade.md). O Financeiro habilitado recebe o lançamento correspondente. [Fiado](pdv-configuracoes.md#venda-fiado-e-troco) registra uma conta pendente e conserva o saldo físico até o recebimento em dinheiro.
- O identificador da solicitação e, para dinheiro, o valor recebido ficam nos dados da venda. O comprovante usa o registro que o servidor confirmou. Nenhuma tabela ou coluna nova é necessária para este fluxo.

## 4. Teste com dados fictícios

Cadastre duas unidades de café a R$ 18,70 e 3 kg de tomate a R$ 12,90/kg. Leia o café duas vezes e tente uma terceira. Confira a recusa sem mudança no total. Digite 0,350 e inclua o tomate. O total deve ser R$ 41,92. Com R$ 50 recebidos, o troco deve ser R$ 8,08. Confirme e confira café zerado, 2,650 kg de tomate e entrada de R$ 41,92.

Depois, venda 1 kg de tomate fiado. Confira R$ 12,90 pendentes para o cliente, 1,650 kg em estoque e o caixa físico inalterado. Confira o estorno e o [histórico do caixa](perfis-caixas.md) em uma base de teste.

Consulte a [tela de venda](../app/checkout.tsx), as [validações da cesta](../lib/checkout.ts), a [API](../app/api/route.ts) e os [testes de integração](../tests/operations.mjs).
