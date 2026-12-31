# Lizzo · Migração de cadastros com Firebird

O titular pode levar **produtos, clientes e fornecedores** de uma base local para uma empresa do Lizzo ou gerar um arquivo Firebird com os cadastros ativos da própria loja. O Lizzo continua na web e usa o banco já configurado. A conversão funciona sob demanda, sem sincronização contínua e sem novas tabelas no Supabase.

## Como usar no painel

1. Entre como titular e abra **Configurações → Importar e exportar**. O fluxo permanece no painel da empresa. Para testar JSON, selecione o [exemplo fictício](../examples/migracao/cadastros.json).
2. Para importar um `.fdb`, escolha **Firebird**. Se aparecer **Em breve**, a equipe precisa [configurar o serviço hospedado](firebird-hospedado.md). A loja não precisa instalar o Docker para usar o painel.
3. Escolha uma cópia autorizada, confira o destino exibido e autorize o envio. A inspeção e a extração enviam a cópia inteira ao serviço. O filtro por empresa limita o que será extraído. Para manter o arquivo na rede da loja, use o conversor avulso descrito abaixo.
4. Confira as tabelas, as colunas e o filtro por empresa da origem. Revise a prévia, a loja de destino, os conflitos e os saldos antes de confirmar a gravação.
5. Para exportar, selecione as categorias permitidas e baixe o pacote JSON ou a base Firebird 3. O arquivo traz os cadastros selecionados, sem o histórico completo do banco. Teste a leitura em uma loja de homologação.

## 1. Preparar o conversor avulso em homologação

Use primeiro o [pacote de exemplo com dados fictícios](../examples/migracao/cadastros.json). O arquivo abre diretamente em **Configurações → Importar e exportar**. Para converter arquivos `.fdb` no próprio computador, tenha o Node.js 22.13 ou posterior e o Docker com suporte a contêineres Linux. Abra outro terminal na raiz do projeto ou na pasta do conversor avulso e execute o comando abaixo.

```bash
npm run fdb
```

Abra [o conversor local](http://127.0.0.1:5195/) no mesmo computador. A primeira preparação baixa a imagem e as dependências. Cada conversão usa um contêiner temporário sem rede, com uma cópia em memória e sem montar as pastas do computador. O endereço só aceita acesso local. Use **Ctrl+C** para fechar a ferramenta.

Em **Lizzo para Firebird**, clique em **Baixar modelo vazio .fdb** para criar a estrutura ou selecione o pacote de exemplo e use **Gerar arquivo .fdb** para testar com dados. Os downloads ficam no computador mesmo depois de fechar o conversor.

## 2. Trazer dados de outra base

1. Obtenha uma cópia consistente e autorizada da base Firebird. Use uma restauração isolada do backup, de preferência com dados fictícios. [O projeto Firebird alerta sobre o risco de copiar arquivos em uso](https://www.firebirdsql.org/manual/qsg25-safety.html). Não use o arquivo da loja em operação. O conversor recebe um banco `.fdb` já restaurado.
2. Em **Firebird para Lizzo**, selecione a cópia. Escolha as tabelas e abra **Colunas associadas** para conferir o mapeamento. O modelo do Lizzo preenche as associações pelos nomes das colunas. Para excluir uma categoria, escolha **Não importar**.
3. Se houver várias empresas na origem, selecione **Coluna da empresa** em cada tabela compartilhada e informe o código da mesma loja. Confira também tabelas sem filtro, pois todas as linhas delas serão consideradas. O conversor não consegue deduzir a empresa a partir dos dados.
4. Clique em **Baixar pacote do Lizzo**. Só os campos mapeados entram no arquivo `.lizzo.json`. Mantenha esse arquivo protegido.
5. No Lizzo, entre como titular e abra **Configurações → Importar e exportar → Importar**. Selecione o pacote. Confira a empresa de destino, as contagens, os registros ignorados e a amostra de até dez registros por categoria. A prévia roda no navegador.
6. Marque a confirmação e clique em **Importar**. Confira os módulos de destino e o saldo inicial em **Estoque**. O log da equipe registra o titular e os totais de cada lote gravado.

### Exemplo de associação

| Cadastro do Lizzo | Tabela da origem | Colunas a associar |
| --- | --- | --- |
| Produtos | `ITENS` | `DESCRICAO` → Nome, `VALOR` → Preço de venda, `CODIGO` → SKU, `QUANTIDADE` → Saldo inicial |
| Clientes | `PESSOAS` | `NOME_COMPLETO` → Nome, `FONE` → Telefone |
| Fornecedores | `PARCEIROS` | `RAZAO_SOCIAL` → Nome, `CORREIO` → E-mail |

A associação é feita por tabela e coluna, sem consultas SQL digitadas pelo operador. Use o nome do fornecedor para vincular um produto. Uma chave numérica de outro sistema precisa ser substituída pelo nome correspondente antes da importação. Se a origem exigir junções, conversão de centavos ou limpeza de dados, prepare uma cópia específica com essas transformações.

## 3. Modelo do Lizzo

| Tabela | Obrigatórios | Opcionais |
| --- | --- | --- |
| `PRODUTOS` | `NOME`, `PRECO` | `SKU`, `GTIN`, `MARCA`, `UNIDADE`, `CUSTO`, `SALDO`, `MINIMO`, `FORNECEDOR`, `LOTE`, `VALIDADE`, `CATEGORIA`, `OBSERVACOES` |
| `CLIENTES` e `FORNECEDORES` | `NOME` | `TELEFONE`, `EMAIL`, `ENDERECO`, `CATEGORIA`, `OBSERVACOES` |

- Informe preços e custos em reais com até duas casas decimais. Use até três casas para saldos e mínimos. Um saldo positivo cria uma entrada de estoque. A operação não cria uma venda nem lança dinheiro no caixa.
- Sem unidade, o Lizzo usa `un`. Cadastre medidas próprias antes de importar. Uma unidade inteira exige saldo inteiro. Ative **Validades** para trazer lote ou validade. Use datas no formato `AAAA-MM-DD`.
- Use texto para SKU, GTIN e telefone. Zeros já perdidos em colunas numéricas da origem não podem ser recuperados automaticamente.
- Produtos usam SKU ou GTIN para reconhecer repetições. Sem os dois, usam o nome. Contatos usam e-mail ou telefone e, na falta de ambos, o nome. Fornecedores também exigem nome inequívoco para os vínculos.
- Um cadastro idêntico é ignorado. Identificadores ambíguos, dados diferentes ou registros arquivados geram conflito. Corrija a linha indicada no pacote ou na cópia de origem. Nenhum cadastro é sobrescrito.

## 4. Exportar do Lizzo

Ative **Relatórios** e a função de exportação. Em **Configurações → Importar e exportar → Exportar**, escolha os cadastros e clique em **Baixar pacote .json**. Inclua fornecedores junto com produtos para manter os vínculos. No conversor, abra **Lizzo para Firebird**, selecione esse arquivo e clique em **Gerar arquivo .fdb**.

O resultado segue o modelo Lizzo em Firebird 3, UTF-8. Cada item de grade sai como produto individual. A exportação não preserva a hierarquia da grade, imagens, histórico de vendas, fiado, financeiro, conversas, credenciais ou permissões. Para recuperação integral, use o processo de backup e restauração do banco da aplicação.

## 5. Limites e conferência

- A leitura atende a bases Firebird 3 (ODS 12) e 4 (ODS 13.0) compatíveis com o ambiente do conversor, até 128 MB. O [mecanismo embarcado do Firebird](https://firebirdsql.org/file/documentation/html/en/refdocs/fbconf/firebird-configuration-reference.html) abre as cópias localmente. Bases criptografadas, outros formatos, views, matrizes, campos calculados e BLOBs ficam fora deste fluxo.
- Cada pacote suporta até 10 mil cadastros e 10 MB. O servidor aceita até 400 registros por lote. A prévia valida o conjunto antes do envio. Cada lote tem sua própria transação e conferência de revisão. Em caso de interrupção, atualize a tela, selecione o mesmo pacote e confira o que já foi registrado antes de retomar.
- Somente o titular pode usar a transferência. O servidor verifica a sessão, a empresa, os módulos ativos e os campos de cada lote. Colaboradores e fundadores em atendimento não podem executar a importação. O filtro da origem depende de quem prepara a cópia.
- Teste com o exemplo. Espere um produto com 2,125 kg, um cliente, um fornecedor e uma entrada de estoque. Reimporte o mesmo arquivo. O saldo deve continuar em 2,125 kg. Altere o preço mantendo o SKU e confira a recusa por conflito.
- Para verificar o conversor isolado, rode `npm run test:fdb` com o Docker ativo. No projeto completo, use também `npm run test:unit`, `npm run build` seguido de `npm run test:hml` e `npm run test:netlify` (PostgreSQL local). O teste com uma base real do sistema de origem ainda precisa ser feito antes da migração de uma loja.
