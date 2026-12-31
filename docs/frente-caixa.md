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
4. **Forma de pagamento.** Se necessário, abra **Aplicar desconto** antes de finalizar. Confira o [fluxo de promoções e ajustes](unidades-descontos-movimentos.md#2-promoções-e-ajustes). Revise a cesta e clique em **Finalizar compra**. Escolher um meio de pagamento ainda não registra a venda.
5. **Pagamento.** Sem cliente identificado, a venda mostra **Consumidor final**. O servidor registra quem operou o caixa e o vendedor selecionado. Sem seleção de vendedor, usa o operador. Em dinheiro, informe o recebido ou escolha **Valor exato**. Para cartão, boleto e transferência, confira a aprovação externa e o valor, marque a confirmação e digite a referência. Para Pix, escolha **Gerar QR Code**, aguarde o crédito e clique em **Concluir venda**. Para fiado, selecione cliente e vencimento e use **Registrar fiado**.
6. **Finalização.** O comprovante só fica disponível quando o saldo é zero e a venda está paga. **Imprimir comprovante** abre a impressão do navegador. Para reimprimir, abra a venda paga em **Vendas**. O CPF digitado durante a compra não é recuperável na reimpressão. **Nova compra** limpa a cesta, cliente, CPF e pagamento e mantém o caixa.

Se o caixa já estiver aberto, a tela começa na compra. Retorne a **Início** para trocar de caixa. Durante a compra, **F2** leva ao leitor, **F4** abre o CPF e **F8** abre as formas de pagamento. O sistema pede confirmação para sair com itens na cesta. O rascunho fica apenas na janela atual.

## 3. Regras e efeitos

- Cada nova leitura do mesmo produto soma quantidade na respectiva linha. A cesta aceita até 80 linhas. Em **Estoque → Unidades**, confira as regras ou cadastre uma medida antes de selecionar a unidade do produto. Compra, estoque e venda usam a mesma medida, sem conversão automática entre embalagens. Unidade, fardo, dúzia e par exigem inteiros em todos os movimentos. Só altere a medida com saldo zerado e sem vínculo com uma grade. Para kg, use até três casas decimais. O preço vem do cadastro e o total é arredondado em centavos por linha.
- A API confere permissões, revisão da empresa, caixa, produtos, preço, saldo e pagamento. Em dinheiro, recusa valor insuficiente e lança só a parcela que fica no caixa. Uma segunda tentativa com o mesmo identificador recupera a venda já registrada. Se a conexão cair e a tela for fechada, confira o histórico antes de iniciar outra compra.
- A confirmação usa a mesma transação de **Nova venda**. Produtos baixam seus próprios saldos, incluindo as [variações](revisao-grade.md). O Financeiro habilitado recebe o lançamento correspondente. [Fiado](pdv-configuracoes.md#venda-fiado-e-troco) registra uma conta pendente e mantém o dinheiro físico inalterado até um recebimento em espécie. O estoque baixa quando os itens são entregues no registro da venda. Uma baixa parcial não libera impressão. A baixa de uma conta vinculada deve ser feita pela venda.
- O identificador da solicitação e, para dinheiro, o valor recebido ficam nos dados da venda. O comprovante usa o registro que o servidor confirmou. Nenhuma tabela ou coluna nova é necessária para este fluxo.

## 4. Teste com dados fictícios

Cadastre duas unidades de café a R$ 18,70 e 3 kg de tomate a R$ 12,90/kg. Leia o café duas vezes e tente uma terceira. Confira a recusa sem mudança no total. Digite 0,350 e inclua o tomate. O total deve ser R$ 41,92. Com R$ 50 recebidos, o troco deve ser R$ 8,08. Confirme e confira café zerado, 2,650 kg de tomate e entrada de R$ 41,92.

Depois, venda 1 kg de tomate fiado. Confira R$ 12,90 pendentes para o cliente, 1,650 kg em estoque e o caixa físico inalterado. Confira o estorno e o [histórico do caixa](perfis-caixas.md) em uma base de teste.

Consulte a [tela de venda](../apps/web/src/features/checkout/checkout.tsx), as [validações da cesta](../packages/domain/src/sales/cart.ts), a [API](../apps/api/src/modules/workspace/workspace.controller.ts) e os [testes de integração](../tests/operations.mjs).

## 5. Impressão e fechamento

Em **Configurações → Identidade visual**, preencha CNPJ, inscrição estadual e endereço se desejar imprimi-los. O comprovante individual registra os itens, o vendedor e os recebimentos. O resumo de turno fica em **Caixa → histórico → Imprimir fechamento** após o fechamento. Para os dois documentos, selecione papel de 80 mm, desative cabeçalhos e rodapés do navegador e confira a prévia. A composição usa 42 colunas. A impressora física precisa de validação. Nenhum desses documentos tem validade fiscal ou autorização da SEFAZ.

O resumo separa as entradas por meio de pagamento. Para calcular a diferença física, some ao fundo de abertura os suprimentos e recebimentos em espécie, desconte sangrias e estornos em espécie e compare com o dinheiro contado. Uma contagem menor indica falta. Pix e cartão ficam fora dessa diferença. Um fiado só entra pelos valores efetivamente recebidos no turno. Fechamentos antigos sem a discriminação de meios exibem apenas dinheiro. O estorno no sistema não devolve dinheiro pelo banco.

## 6. Pix por empresa

**Teste local.** Em `npm run homologar`, o QR contém um identificador sem valor bancário. Confira que **Concluir venda** está bloqueado, use **Simular crédito no banco** e confirme. Confira o comprovante marcado como teste. O simulador fica desligado no servidor PostgreSQL. O Pix do caixa é independente da cobrança da mensalidade da Lizzo.

**Integração.** Cada empresa escolhe entre as contas que a administração conectou ao servidor para seu identificador. Valide o recebimento em ambiente de teste do banco antes de habilitar. A integração gera um [BR Code estático com valor e txid](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf) e consulta os recebimentos pelo contrato da [API Pix do Banco Central](https://github.com/bacen/pix-api). Ter uma chave Pix por si só não habilita a consulta.

1. Configure no servidor `LIZZO_ENABLE_POS_PIX=true` e `LIZZO_PIX_ACCOUNTS` como um único JSON privado. O exemplo abaixo usa dados fictícios. Substitua a chave externa pelo ID da empresa e inclua uma entrada por conta.
2. O campo `api` deve ser uma base HTTPS de confiança que aceite `GET /pix?inicio=...&fim=...&txid=...` com autorização Bearer. Quando o banco exigir certificado de cliente, renovação de token ou formato diferente, use um adaptador que cuide desses requisitos e normalize a resposta. O servidor do Lizzo não realiza essas etapas. Restrinja o token à consulta da conta correta. Nunca publique os valores no Git ou no navegador. A chave recebedora consta do QR por definição.
3. Após aplicar as variáveis e publicar a versão, o proprietário seleciona **Configurações → Identidade visual → Conta para receber Pix** e salva. Somente o proprietário pode mudar essa seleção.
4. Confira uma cobrança de teste, inclusive divergência de valor, atraso e devolução. O caixa consulta o banco enquanto a janela está aberta e verifica novamente ao gravar. A resposta precisa conter em `pix` uma única transferência válida com `txid`, `chave`, `valor` decimal, `horario` e `endToEndId` correspondentes, sem devolução. O sistema grava a referência junto com a venda e bloqueia reutilização. A geração do QR sozinha não baixa estoque nem confirma pagamento.

```json
{"ID_DA_EMPRESA":{"principal":{"name":"Banco da loja","key":"loja@example.test","recipient":"Mercado de teste","city":"Recife","api":"https://integracao.example.test/v2","token":"SUBSTITUIR_NO_SERVIDOR"}}}
```

**Falha de conexão.** Fechar a tela não cancela um QR estático. A consulta não continua em segundo plano. Se o banco tiver recebido e a gravação falhar, mantenha o pedido aberto e tente a mesma operação novamente. Se perdeu a janela, confira o extrato e o histórico antes de cobrar outra vez. Ainda não há conciliação automática de cobranças abandonadas nem integração direta com maquininhas. Em dinheiro, cartão, boleto e transferência, o operador responde pela conferência do recebimento.
