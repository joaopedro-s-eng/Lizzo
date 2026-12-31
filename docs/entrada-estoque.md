# Lizzo · Entrada de mercadorias

**Objetivo.** Registrar o que a loja recebeu, atualizar o saldo e conferir cada movimento em **Estoque → Histórico**. O recebimento aceita uma lista manual ou o XML de uma NF-e. A confirmação não gera conta a pagar, pagamento nem emissão fiscal.

## 1. Acesso e preparação

| Perfil ou situação | O que pode fazer |
| --- | --- |
| Dono da loja | Habilitar o recurso em **Configurações → Funções → Entrada de mercadorias** e salvar. O recurso começa ativo quando Estoque está habilitado. |
| Colaborador com Estoque e permissão de recebimento | Receber mercadorias e consultar o histórico da empresa autorizada. Sem o módulo, a API recusa a operação. |
| Fundador | Atuar nos ambientes internos. Na loja de um cliente, precisa de suporte autorizado pelo dono ou de vínculo aceito com permissão de Estoque. A personalização da loja exige suporte autorizado. |

Desmarcar a opção desativa **Dar entrada** e preserva os registros. O ajuste individual em **Movimentar**, o saldo inicial, as vendas e os estornos continuam seguindo suas próprias regras. Para retirar todo acesso de um colaborador ao estoque, revise a permissão do módulo em **Acessos**.

Cadastre os produtos ativos antes de receber. Para definir uma nova medida, consulte o [cadastro de unidades](unidades-descontos-movimentos.md#1-unidades-de-medida). O código de barras (GTIN) é opcional. Quando informado, deve ter 8, 12, 13 ou 14 dígitos e dígito verificador válido. O sistema preserva zeros à esquerda e rejeita códigos equivalentes repetidos na empresa, inclusive em produtos arquivados.

## 2. Entrada manual

1. Abra **Estoque → Dar entrada**. Para começar com um produto selecionado, use **Entrada** na linha dele ou **Dar entrada** nos detalhes.
2. Em **Documento**, informe uma referência como `Fornecedor A / Pedido 57`. O campo é opcional. Sem ele, duas confirmações independentes podem representar entradas distintas.
3. Escolha o produto e informe a quantidade recebida. Confira a regra em **Estoque → Unidades**. Medidas inteiras, como `un` e `fardo`, não aceitam frações. As demais aceitam até três casas decimais. A quantidade deve ser positiva.
4. Informe o custo unitário se quiser substituir o cadastro. Em branco, a linha usa o custo vigente. Zero é um novo custo válido. Use **Adicionar item** ou **Remover item** para ajustar a lista de 1 a 100 linhas.
5. Revise o total e as observações. Clique em **Confirmar entrada** uma vez. Em **Histórico**, pesquise pelo documento e abra cada movimento para conferir os valores.

**Exemplo.** A loja tem 4 pacotes de café a R$ 10,00 cada. Recebe 3 a R$ 12,00 e mais 2 sem informar custo na segunda linha. O saldo passa a 9 pacotes e o custo cadastrado passa a R$ 12,00. O histórico registra R$ 36,00 e R$ 24,00. O preço de venda permanece igual. O sistema aplica os custos na ordem da lista e não calcula média ponderada.

## 3. Importar XML de NF-e

1. Na janela de entrada, selecione um XML de até 3 MB com uma única nota e de 1 a 100 itens. Uma leitura bem-sucedida substitui a lista em revisão. A chave de 44 dígitos fica bloqueada para edição.
2. Confira os vínculos sugeridos. Com GTIN comercial válido, a busca usa `cEAN`. Sem GTIN válido, compara `cProd` ao SKU da loja. O código do fornecedor pode identificar outro produto na loja. Confira o nome e a embalagem.
3. Se não houver correspondência, escolha um produto ativo e preencha os valores. Trocar o produto limpa quantidade e custo. Se a unidade divergir, faça a conversão. Por exemplo, 2 caixas com 12 unidades a R$ 60,00 por caixa equivalem a 24 unidades a R$ 5,00.
4. Revise todas as linhas. Com a unidade correspondente, o formulário sugere `qCom` e arredonda `vUnCom` para centavos. O total considera os custos revisados, sem ratear frete ou impostos. Só **Confirmar entrada** altera o estoque.

O navegador lê o arquivo localmente. O servidor recebe o documento, os itens revisados e as observações, sem receber o XML original. A leitura não verifica assinatura, destinatário ou autorização na SEFAZ. PDF e foto não são aceitos.

## 4. Falhas e conferência

| Situação | Resultado esperado e ação |
| --- | --- |
| Arquivo inválido ou grande demais | A confirmação fica bloqueada. Selecione outro arquivo ou use **Voltar à revisão** para recuperar a lista anterior. |
| Documento já recebido na mesma empresa | A operação é recusada mesmo com diferenças de maiúsculas e minúsculas. Procure a referência no histórico antes de tentar de novo. |
| Produto arquivado, de outra loja ou quantidade inválida | Nenhuma linha é gravada. Atualize a tela e confira os produtos. |
| Outro usuário alterou a empresa durante a revisão | Atualize o saldo e o histórico antes de refazer a operação. Reenviar a mesma requisição já processada não duplica a entrada. |
| Saldo incorreto após confirmação | Confira o documento original. Para corrigir quantidade, registre o ajuste em **Movimentar** com o motivo e a referência. Confira o custo separadamente. |

## 5. Implementação e homologação

A [tela de estoque](../apps/web/src/features/records/records.tsx) abre o [formulário de recebimento](../apps/web/src/features/inventory/receive.tsx). A [API](../apps/api/src/modules/workspace/workspace.controller.ts) valida sessão, empresa, permissão e revisão. As [regras da operação](../packages/domain/src/inventory/movements.ts) calculam os saldos antes da gravação. A operação `receive` grava os produtos, um movimento `moves` por linha e o evento de auditoria na mesma transação. O cadastro e a configuração usam os campos flexíveis existentes. Esta entrega dispensa migração SQL.

Execute o [roteiro de homologação](homologacao.md) com dados fictícios. Os [testes de operações](../tests/operations.mjs) rodam nas suítes locais D1 e PostgreSQL.

| Etapa | O que fazer | Critério de aceite |
| --- | --- | --- |
| A | Reproduzir o exemplo manual acima. | Saldo 9, custo R$ 12,00, dois movimentos, nenhuma nova conta financeira. |
| B | Abrir XML, conferir um GTIN conhecido e cancelar. | Nenhum saldo ou custo muda. |
| C | Importar com unidade divergente e confirmar após conversão. | Campos para conversão em branco antes da revisão. A chave aparece no histórico após salvar. |
| D | Repetir a mesma chave na loja e testar uma segunda linha inválida em outro pedido. | Nenhuma gravação parcial ou duplicada. |
| E | Desmarcar o recurso, salvar e reabrir Estoque. | Atalhos de recebimento ocultos, operação recusada na API e histórico preservado. |
