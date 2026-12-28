# Lizzo · Revisão da grade de produtos

**Conclusão.** A baixa e a reposição por variação funcionaram no teste. A regra permite estoque sem variação e há três inconsistências que merecem correção. Esta revisão manteve as regras atuais e acrescentou testes de regressão.

## 1. Como a grade funciona

Em **Estoque → produto → Grade de produtos**, informe valores separados por vírgula. O sistema combina cada cor ou modelo com cada tamanho ou opção. Por exemplo, “Azul, Preto” e “P, M” criam quatro variações. É possível usar só uma dimensão. A API aceita até 60 combinações por operação.

Cada variação é um produto de estoque com identificador próprio, vínculo `parentId` e texto `variant`. Ela começa com saldo e mínimo zero. Copia preço, custo, unidade, marca, categoria e foto no momento da criação. SKU e GTIN devem ser cadastrados por variação. Preço e nome passam a ser independentes. Renomear a camiseta original não renomeia automaticamente as variações.

A linha **Geral · sem variação** continua vendável e representa mercadoria ainda sem classificação. O total mostrado na grade soma o saldo geral e o das variações ativas. A grade não distribui o saldo original ao criar as combinações.

| Movimento de exemplo | Geral | Azul / P | Azul / M | Total ativo |
| --- | ---: | ---: | ---: | ---: |
| Criar duas variações | 2 | 0 | 0 | 2 |
| Receber quatro peças P | 2 | 4 | 0 | 6 |
| Vender uma peça P | 2 | 3 | 0 | 5 |
| Estornar essa venda | 2 | 4 | 0 | 6 |

Se as duas peças do saldo geral já forem parte das quatro peças P, lançar uma nova entrada de quatro inflará o estoque. Para lojas que exigem classificação de cada peça, recomendo uma transferência auditada do saldo geral e, depois, bloquear a venda do produto-base. A escolha depende de a loja admitir mercadoria sem classificação.

## 2. Casos reproduzidos

Use dados fictícios em uma empresa de teste. Os casos abaixo foram verificados na função de negócio do servidor, independentemente dos controles dos formulários.

| Prioridade | Como reproduzir | Comportamento atual e impacto | Correção sugerida |
| --- | --- | --- | --- |
| Alta | Com a unidade `un`, movimentar uma entrada manual de 1,5. | O ajuste aceita a fração. Recebimento e venda exigem inteiros, então pode sobrar uma fração impossível de vender. | Validar a quantidade no cadastro inicial e em todo ajuste. Conferir saldos antigos antes de aplicar a regra. Manter frações para kg e outras unidades divisíveis. |
| Alta | Receber uma variação, vender parte dela e arquivá-la ainda com saldo. | O saldo sai do total ativo, embora continue gravado. Um estorno que precise consultar o produto arquivado pode exigir sua reativação. | Impedir arquivamento com saldo e definir como estornar vendas de itens arquivados. Preservar o histórico dos movimentos. |
| Média | Criar “Azul / P” e depois digitar “Azul/P” como uma única opção. | A verificação ignora maiúsculas, mas considera os espaços junto à barra. Duas fichas podem dividir o saldo da mesma combinação. | Usar uma chave normalizada por dimensão no servidor e no formulário. Revisar colisões existentes antes de consolidar qualquer registro. |

## 3. Verificação

Execute `npm run test:unit` e procure o caso **grade mantém o saldo original separado e movimenta só a combinação vendida**. Ele cobre estoque independente, preço e custo iniciais, identificação própria, variação repetida com caixa diferente, subgrade, unidade, proteção do produto-base, recebimento, venda e estorno. Os três problemas da tabela continuam abertos.

A [tela de grade](../app/pos.tsx) monta as combinações. A [regra transacional](../lib/operations.ts) valida e movimenta os registros. Os [testes unitários](../tests/pdv.mjs) e a [homologação da API](../tests/operations.mjs) exercitam o fluxo.
