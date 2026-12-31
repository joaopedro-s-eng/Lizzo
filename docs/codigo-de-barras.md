# Leitor de código de barras do Lizzo

O leitor tem duas funções. Em **Estoque**, sugere dados para cadastrar um produto. Em **Vendas**, localiza um item já cadastrado na empresa e o adiciona ao carrinho pelo preço da loja.

## Demonstração sem gravar dados

1. Abra o [Lizzo local](http://127.0.0.1:5194/entrar) e entre na empresa de teste. O perfil precisa de acesso a **Estoque** e **Vendas**.
2. Acesse **Estoque → Novo produto** e digite `3017620422003` em **Código de barras**.
3. Clique em **Buscar** ou pressione **Enter**. Na verificação da integração, o catálogo identificou Nutella e sugeriu marca e categoria. Os dados do catálogo podem mudar.
4. Confira os campos e a fonte indicada. Edite a marca e consulte o código novamente para verificar que a edição manual é preservada.
5. Clique em **Cancelar** para sair sem criar um produto. Se aparecer **Ver produto**, esse código já existe na empresa. Abra o cadastro existente ou experimente outro produto.

## Cadastro e venda

| Forma de leitura | No cadastro | Na venda |
| --- | --- | --- |
| Câmera | Clique em **Ler com câmera** e centralize as barras na moldura. | Abra **Vendas → Nova venda → Ler** e aponte a câmera para o código. |
| Leitor USB em modo teclado | Clique no campo **Código de barras** e faça a leitura. | Clique na busca de produtos e faça a leitura. |
| Digitação | Digite o código e clique em **Buscar**. | Digite o código na busca e pressione **Enter**. |

Se o leitor USB não enviar Enter automaticamente, pressione a tecla após a leitura. A câmera precisa de permissão do navegador. O vídeo é processado no dispositivo. Para interromper a leitura, feche a câmera ou o formulário.

No cadastro, revise **Nome do produto**, **Marca** e **Categoria**. Informe o preço da loja e, se necessário, custo unitário, quantidade inicial, estoque mínimo, unidade e foto. O SKU continua disponível para o código interno. O campo de código de barras é opcional. Clique em **Salvar** apenas depois de conferir o produto e a embalagem.

Na venda, a leitura considera o estoque da empresa atual. Um segundo escaneamento do mesmo produto soma uma unidade. Por exemplo, duas leituras de um produto de R$ 12,50 devem mostrar duas unidades e total de R$ 25,00 em um carrinho inicialmente vazio. **Confirmar venda** registra a operação. Para testar sem movimentar o estoque, escolha **Cancelar**.

## Solução de problemas

| Situação | O que conferir |
| --- | --- |
| O navegador recusou a conexão | No computador do projeto, execute `npm run homologar` na pasta que contém `package.json`. Aguarde a mensagem de servidor pronto na porta 5194 e mantenha o processo ativo. |
| O leitor não aparece | Confira a empresa selecionada, os módulos ativos e as permissões do usuário. Se estiver vendo uma compilação antiga, encerre o servidor local, execute `npm run build` e depois `npm run homologar`. |
| A câmera não abre | Verifique se há câmera disponível, permissão no navegador e outro aplicativo usando a câmera. Em outro dispositivo, use uma instalação HTTPS. O endereço `127.0.0.1` aponta para o próprio dispositivo. |
| Código inválido | Confira todos os dígitos, inclusive zeros iniciais. Para um código interno, use o campo **Código (SKU)**. |
| Código já cadastrado | Abra **Ver produto**. Para reposição, use **Movimentar estoque**. Verifique se o item foi arquivado antes de tentar cadastrá-lo de novo. |
| Produto ausente, catálogo indisponível ou limite atingido | Complete o cadastro manualmente. Se o limite foi atingido, tente novamente depois. O provedor também pode aplicar uma cota diária. |
| A venda não encontra o produto | Confira se o item está salvo na empresa atual, ativo e com quantidade disponível. A venda não pesquisa em catálogos externos. |

O ambiente local usa D1 e R2 em `.wrangler/nexo-local`. Preserve essa pasta ao reiniciar. A instalação online usa PostgreSQL no Supabase e mantém registros independentes. Para instruções sobre a primeira conta e a compilação, consulte o [README](../README.md).

## Integração e armazenamento

O [componente de câmera](../apps/web/src/features/inventory/barcode-camera.tsx) carrega o [ZXing](https://github.com/zxing-js/browser) ao iniciar a leitura. O [formulário](../apps/web/src/features/inventory/product-fields.tsx) procura primeiro na empresa atual. O [validador](../packages/domain/src/inventory/gtin.ts) confere o dígito verificador dos códigos de 8, 12, 13 e 14 dígitos. Para comparar códigos equivalentes, completa com zeros à esquerda até 14 posições. O valor salvo conserva a quantidade original de dígitos.

### Consulta de um produto novo

`POST /api/produtos` requer a sessão do Lizzo, uma requisição da própria aplicação e os cabeçalhos `Content-Type: application/json` e `x-nexo: 1`. Substitua o identificador do exemplo pelo UUID da empresa selecionada.

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "gtin": "3017620422003"
}
```

| HTTP | Resultado esperado |
| --- | --- |
| 200 | `product` contém `name`, `source`, `sourceUrl` e, quando disponíveis, `brand` e `category`. Se não houver resultado utilizável, retorna `{"product":null}`. |
| 400 | Corpo inválido ou código com formato ou dígito incorreto. |
| 401 | Sessão ausente ou expirada. |
| 403 | Solicitação sem autorização, empresa inacessível ou módulo indisponível. |
| 409 | A empresa já possui um produto com código equivalente. |
| 429 | Limite de consultas atingido. |
| 502 | Falha na comunicação com o catálogo ou resposta inesperada. |

A [rota](../apps/api/src/modules/inventory/catalog.controller.ts) apenas consulta. Ao clicar em **Salvar**, o [formulário de estoque](../apps/web/src/features/records/record-form.tsx) usa `POST /api` com `op: "save"` e `entry.kind: "stock"`. A [operação de gravação](../packages/domain/src/operations/transact.ts) verifica duplicidade na empresa e guarda `gtin`, `brand` e `catalogSource` no JSON do registro. O mesmo código pode existir em empresas diferentes.

### Ordem das fontes

O [serviço de consulta](../apps/api/src/infrastructure/catalog/product-catalog.ts) usa a primeira sugestão com nome e código compatível. A loja decide o que salvar. Ele nunca importa valores de venda ou custos externos.

1. **Bluesoft Cosmos, opcional.** Para priorizar essa base brasileira, configure `LIZZO_COSMOS_TOKEN` somente no servidor conforme a [documentação da API](https://cosmos.bluesoft.com.br/api). Na Netlify use uma variável secreta no contexto de produção, disponível para Functions, e refaça o deploy. Este token é enviado exclusivamente ao Cosmos. Sem token, o Lizzo começa pela próxima fonte.
2. **Open Food Facts.** A [consulta universal](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/scanning-cosmetics-pet-food-and-other-products/) inclui Open Beauty Facts, Open Pet Food Facts e Open Products Facts e prioriza nomes em português. O crédito dos dados dessas bases inclui a [licença ODbL](https://opendatacommons.org/licenses/odbl/1-0/).
3. **UPCitemdb.** Se as consultas anteriores falharem ou não houver resultado, o servidor consulta a modalidade Explorer sem chave. Confira as [cotas do serviço](https://devs.upcitemdb.com/) e os [termos de uso](https://www.upcitemdb.com/terms) antes de adotar essa modalidade em produção. A cota externa é compartilhada pelas lojas que usam a mesma saída de rede.

Os provedores recebem o GTIN. Empresa, identidade do operador, imagens da câmera, custo e preço da loja ficam no Lizzo. O limite interno é de 15 requisições externas por minuto para a instalação. Cada tentativa e o eventual redirecionamento do Open Food Facts contam separadamente. O tempo máximo é de quatro segundos para a consulta universal e três para cada outra fonte. As fontes podem estar incompletas, inclusive para produtos regionais e embalagens diferentes.

## Como validar alterações

Use Node.js 24 e as dependências instaladas. Na raiz do repositório, execute os comandos a seguir.

```sh
npm run test:catalog
npm run build
npm run test:hml
```

- [Testes do catálogo](../tests/product-catalog.mjs) usam respostas simuladas para conferir códigos, nomes em português, redirecionamentos, itens ausentes e respostas inválidas.
- [Homologação local](../scripts/check-hml.mjs) executa o Worker compilado no Miniflare com bancos temporários. Os [cenários de integração](../tests/operations.mjs) verificam permissões, duplicatas, isolamento, venda, estorno e restauração. Para incluir a consulta de exemplo pela internet, defina `LIZZO_TEST_CATALOG_ONLINE=1` apenas para essa execução.
- Para verificar a compilação da versão online sem publicar, execute `npm run build:netlify`. A compilação não valida uma conexão real com o Supabase.

**Validação física pendente.** As leituras por câmera foram exercitadas com imagens simuladas e a entrada por teclado foi testada no navegador. Antes de usar no caixa, teste a câmera e o leitor USB da loja com uma embalagem real. Confira a identificação, o encerramento da câmera após a leitura e o incremento de uma unidade por leitura na venda.
