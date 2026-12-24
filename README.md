# Lizzo | Homologação

Lizzo é um sistema de gestão modular e multiempresa. Cada negócio tem seus próprios usuários, módulos e dados de vendas, estoque, financeiro, agenda e logística.

**Para testar em dupla pela internet**, siga o [guia de homologação com Netlify, GitHub e Supabase](supabase/servidor/README.md). A versão online usa Next.js, PostgreSQL e login próprio. A versão local abaixo usa Cloudflare D1 e R2. As duas instalações mantêm dados independentes.

Para clonar pelo GitHub com SSH e abrir o projeto no VS Code, execute os comandos abaixo.

```bash
git clone git@github.com:joaopedro-s-eng/Sistema-gerenciamento-financeiro.git
cd Sistema-gerenciamento-financeiro
code Lizzo.code-workspace
```

A página inicial apresenta o plano Essencial por **R$ 140 por mês** e um orçamento personalizado. A versão é de teste. Não gera cobrança, renovação, nota fiscal ou envio automático de e-mail. Use apenas dados fictícios e uma senha exclusiva para a homologação.

## Rodar localmente sem serviços externos

1. Abra a pasta clonada ou extraia o ZIP. Use Node.js 24 e npm. Abra um terminal na pasta onde está `package.json`.
2. Execute `npm run homologar`. Na primeira execução o comando instala as dependências, compila e prepara um banco local novo. Aguarde a mensagem de servidor pronto.
3. Acesse [a página inicial local](http://127.0.0.1:5194/). Os dados locais e os da prévia privada são separados.
4. Abra [o cadastro inicial do administrador](http://127.0.0.1:5194/administracao) em uma janela sem sessão. Use um e-mail de teste e uma senha com 12 a 128 caracteres. Só há um titular nesta versão. Esse cadastro fecha automaticamente após o primeiro uso. Não existe senha padrão ou recuperação por e-mail.
5. Encerre com Ctrl+C. Para voltar, rode o mesmo comando na mesma pasta. O banco e as imagens locais ficam em `.wrangler/nexo-local`. Não apague a pasta se quiser manter os registros. Quando alterar o código, rode `npm run build` antes de reiniciar.

O servidor local escuta somente em 127.0.0.1. Não o exponha pela internet. O projeto exige login próprio e uma sessão válida para os dados de gestão. O acesso privado do Sites também tem a verificação externa da hospedagem. O login externo sozinho não abre o painel.

## Homologar os dois fluxos

| Caminho | Resultado esperado |
| --- | --- |
| Página inicial → Personalizar sistema | O formulário coleta nome, contato, segmento, empresa e necessidades. O envio cria uma solicitação de teste. |
| Painel do fundador → Solicitações de personalização | A lista mostra os 100 pedidos mais recentes. Marque “Em contato” ou “Concluída”. Nenhuma mensagem é enviada. |
| Página inicial → Assinar por R$ 140/mês | Em outra janela privada, crie uma conta de cliente ou faça login. Preencha nome e segmento da empresa e confirme a simulação. O valor cobrado é zero. |
| Acessar minha empresa | A empresa começa vazia, com Vendas, Estoque, Financeiro, Clientes e Relatórios. Repetir a simulação mantém a mesma empresa para essa conta. |
| Entrar | A conta de cliente acessa as empresas permitidas. A conta titular também pode administrar os módulos e consultar o roteiro de homologação. |
| Personalização | Na empresa escolhida, ajuste marca, campos, módulos e cores. A desativação conserva o histórico. A duplicação cria uma empresa com registros em branco. |
| Acessos | Cadastre o nome e o e-mail de teste do colaborador. O link vale 24 horas e precisa ser aberto em uma janela com o e-mail correto. Aceite o convite após criar a conta ou entrar. O link é de uso único. |
| Homologação | Execute os oito cenários de cada empresa, registre cada resultado e exporte o JSON. A atividade recente registra as 15 últimas operações do fluxo principal. Não é um registro completo de auditoria. |

Nunca compartilhe a senha de fundador. O acesso externo à publicação privada continua restrito ao titular. Para testar dois perfis sem compartilhar credenciais, use duas janelas com sessões independentes na instalação local.

## Produtos com código de barras

O [guia do leitor de código de barras](docs/codigo-de-barras.md) inclui uma demonstração sem gravação, o roteiro de venda, a solução de problemas e a referência da API.

Com acesso a **Estoque** e **Vendas**, abra **Estoque → Novo produto**. Use **Ler com câmera**, um leitor USB no modo teclado ou digite o código e pressione **Enter**. Para experimentar, use `3017620422003`. A câmera precisa de permissão do navegador e de HTTPS ou acesso local no próprio dispositivo. O endereço `127.0.0.1` do computador não abre no celular.

O Lizzo valida GTIN-8, UPC-A, EAN-13 e GTIN-14, preserva os zeros iniciais e mantém o SKU separado. Um código já cadastrado na empresa abre a opção **Ver produto**, inclusive para itens arquivados. Ao consultar um código novo, o servidor envia apenas o identificador do produto como dado da loja à [API universal do Open Food Facts](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/scanning-cosmetics-pet-food-and-other-products/). A câmera é processada no dispositivo pelo [ZXing](https://github.com/zxing-js/browser).

Revise nome, marca e categoria, informe o preço, o custo e a quantidade e clique em **Salvar**. O catálogo é colaborativo e pode ter dados incompletos. Se a consulta falhar ou não encontrar o item, complete o formulário manualmente. Em **Vendas → Nova venda**, use **Ler** ou leia o código no campo de busca com Enter para adicionar o produto cadastrado ao carrinho. Essa etapa consulta somente o estoque da empresa.

A integração de leitura é gratuita e dispensa chave. O servidor limita as consultas externas a 15 requisições por minuto compartilhadas, incluindo redirecionamentos. Os dados podem vir de Open Food Facts, Open Beauty Facts, Open Pet Food Facts ou Open Products Facts. O cadastro mantém o crédito e a referência à [licença ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Antes de publicar, consulte os [termos, limites e formulário de uso do provedor](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/).

## Testes reproduzíveis

Na pasta do projeto com as dependências instaladas, execute uma linha por vez.

```sh
npx tsc --noEmit --noUnusedLocals
npm run test:catalog
npm run build
npm run test:hml
```

O último comando cria bancos temporários em portas de loopback, aplica as migrações e testa cadastro, senha inválida, logout, convites, restrições de acesso, operações financeiras e de estoque, agendas, duplicação, formulários, assinatura simulada e restauração de uma cópia local com imagens. O teste usa empresas e identidades fictícias. Não acessa a instalação hospedada.

Os testes do catálogo usam respostas simuladas. Para incluir uma consulta pública de exemplo na homologação, defina `LIZZO_TEST_CATALOG_ONLINE=1` antes de executar `npm run test:hml`.

## Antes de liberar para produção

- Mantenha produção e homologação em ambientes independentes. As empresas de um mesmo ambiente compartilham uma aplicação. O protótipo usa React, Vinext, Workers, D1 e R2. O arquivo `.openai/hosting.json` identifica a instalação de teste e não deve ser reutilizado como identidade de outra publicação.
- A configuração de inicialização `NEXO_HML_INIT=owner-private` é exclusiva da instalação protegida pelo titular no Sites. Remova-a após o cadastro inicial antes de ampliar o público. O modo `local-only` só é usado pelo servidor de loopback. Não publique esses modos como cadastro de administrador em um serviço aberto.
- Para login próprio em um domínio comum, configure hospedagem HTTPS e autenticação de produção. Remova a dependência da identidade da prévia privada nessa implantação, preserve as permissões no servidor e provisione os administradores de forma restrita. Inclua verificação de e-mail, recuperação de senha e segundo fator para fundadores. Nesta versão, a senha usa scrypt com sal individual, o cookie é HttpOnly e as sessões vencem em oito horas. A revogação é conferida nas requisições e a tela revalida o acesso ao recuperar o foco e periodicamente.
- Torne públicos somente a página comercial e os pontos de cadastro, contato e login necessários. Revise a política de dados, o tratamento de contatos, os limites de uso e os registros de auditoria. Mantenha as páginas internas fora da indexação. A página inicial de homologação usa noindex. Na publicação comercial, configure domínio, indexação, sitemap e Search Console. A inclusão pelo Google não é automática.
- Para cobrança mensal real, substitua a simulação por um provedor com ambiente de testes. O servidor deve validar o valor, a assinatura dos eventos, a empresa e o identificador do pagamento. Teste aprovação, repetição de notificações, falha, cancelamento, estorno e renovação antes de liberar acesso por cobrança. Trate o pagamento da mensalidade da plataforma separadamente das vendas de cada empresa.
- Valide emissão fiscal com o responsável contábil e os ambientes de teste adequados. O financeiro registra operações manuais. Não há confirmação bancária, emissão fiscal nem envio a um assistente de IA nesta versão.
- Teste várias empresas simultâneas com o volume esperado, pagine consultas e agregue relatórios no servidor antes de aumentar a carga. A interface ainda carrega os registros autorizados da empresa em cada atualização. Configure alertas, cópias de banco e imagens, ensaio de recuperação real e reversão de implantação. O teste de restauração local não comprova recuperação da hospedagem.
- Faça um piloto com uma empresa e libere as seguintes após conferir isolamento, saldos, estoque, acessos e restauração. Uma indisponibilidade na infraestrutura compartilhada pode afetar várias empresas.
