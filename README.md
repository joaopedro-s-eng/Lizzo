# Lizzo | Homologação

Lizzo é um sistema de gestão modular e multiempresa. Cada negócio tem seus próprios usuários, módulos e dados de vendas, estoque, financeiro, agenda e logística.

O fundador entra em **Empresas e clientes**. A lista mostra a empresa, o responsável da assinatura, o plano e a situação de acesso. O Mercado Aurora fica como ambiente interno e não é atribuído ao fundador. Só o titular do perfil pode editar seu nome e cargo. A senha da conta é redefinida por link de uso único enviado ao e-mail. As senhas dos perfis internos são separadas.

- [Revisão da integração, pendências e roteiro para publicar a main](docs/revisao-integrada.md)
- [Criar contas e fundadores pelo painel e conferir o primeiro acesso](docs/segundo-fundador.md)
- [Frente de caixa, leitor, pagamento e comprovante](docs/frente-caixa.md)
- [Revisão da grade, testes e pendências de estoque](docs/revisao-grade.md)
- [Etiquetas de preço, modelos, importação e impressão](docs/etiquetas.md)
- [Guia da versão · cadastro por ramo, PDV, fiado, troco, pagamentos e testes](docs/pdv-configuracoes.md)

- [Guia do PDV, grade de produtos, caixa, relatórios e permissões](docs/pdv-atendimento.md)
- [Segundo login, perfis de acesso, múltiplos caixas, histórico e layouts](docs/perfis-caixas.md)
- [Central de atendimento, encerramento, avaliação e WhatsApp](docs/central-atendimento.md)
- [Relatório funcional do Essencial, Personalizado e suporte autorizado](docs/relatorio-funcional.md)
- [Fluxos disponíveis, matriz de permissões e próximos passos](docs/fluxos.md)
- [Entrada de estoque manual e por XML de NF-e](docs/entrada-estoque.md)
- [Como testar, atualizar uma instalação anterior e planejar a reversão](docs/homologacao.md)
- [Privacidade, responsabilidades e pendências para uso real](docs/privacidade.md)
- [Configuração da recuperação por e-mail e testes sem envio externo](docs/recuperacao.md)
- [Ativar o login Google via Supabase Auth](docs/google.md)
- [Banco sob demanda, inatividade e teste opcional do Neon](docs/banco-sob-demanda.md)
- [Análise das próximas etapas para equipe, PDV, arquivos e integrações](docs/arquitetura.md)

**Antes de publicar**, faça backup. Em uma instalação com titular cadastrado, aplique no banco de homologação somente as etapas pendentes, nesta ordem — [03_perfis.sql](supabase/servidor/03_perfis.sql), [04_recuperacao.sql](supabase/servidor/04_recuperacao.sql), [05_google.sql](supabase/servidor/05_google.sql), [06_midias_atendimento.sql](supabase/servidor/06_midias_atendimento.sql), [07_whatsapp.sql](supabase/servidor/07_whatsapp.sql), [08_segundo_fundador.sql](supabase/servidor/08_segundo_fundador.sql) e [09_contas_painel.sql](supabase/servidor/09_contas_painel.sql). A etapa 06 habilita gravações em instalações PostgreSQL anteriores. A etapa 07 cria a caixa de mensagens do WhatsApp. A etapa 08 prepara a segunda vaga. A etapa 09 habilita **Administração → Contas → Nova conta**, com múltiplos fundadores e troca obrigatória da senha inicial. Ambas preservam as contas existentes. Só o dono da loja pode autorizar o acesso de suporte. Valide a recuperação por e-mail e o login com senha antes de ativar o Google. O modo local atualiza o D1 ao iniciar, sem SQL remoto.

**Para testar em dupla pela internet**, siga o [guia de homologação com Netlify, GitHub e Supabase](supabase/servidor/README.md). A versão online usa Next.js, PostgreSQL e login próprio. A versão local abaixo usa Cloudflare D1 e R2. As duas instalações mantêm dados independentes.

Para clonar pelo GitHub com SSH e abrir o projeto no VS Code, execute os comandos abaixo.

```bash
git clone git@github.com:joaopedro-s-eng/Sistema-gerenciamento-financeiro.git
cd Sistema-gerenciamento-financeiro
code Lizzo.code-workspace
```

A página inicial apresenta o plano Essencial por **R$ 140 por mês** com os 12 recursos de gestão e o editor da empresa incluídos. O Personalizado mantém o mesmo catálogo e prevê ganho de eficiência e mais tokens de IA. A consulta comercial ainda não altera o plano. A contratação e os pagamentos locais são simulados. O checkout mensal externo requer configuração explícita. Não há renovação ou emissão fiscal. Só a recuperação de senha envia e-mail, se configurada. Use dados fictícios e uma senha exclusiva para a homologação.

## Rodar localmente sem serviços externos

1. Abra a pasta clonada ou extraia o ZIP. Use Node.js 24 e npm. Abra um terminal na pasta onde está `package.json`.
2. Execute `npm run homologar`. Na primeira execução o comando instala as dependências, compila e prepara um banco local novo. Aguarde a mensagem de servidor pronto.
3. Acesse [a página inicial local](http://127.0.0.1:5194/). Os dados locais e os da prévia privada são separados.
4. Abra [o cadastro inicial do administrador](http://127.0.0.1:5194/administracao) em uma janela sem sessão. Use um e-mail de teste e uma senha exclusiva de 6 a 128 caracteres. Só há um titular nesta versão. O cadastro fecha após o primeiro uso. Guarde a senha. A recuperação só envia mensagens com o remetente configurado.
5. Encerre com Ctrl+C. Para voltar, rode o mesmo comando na mesma pasta. O banco e as imagens locais ficam em `.wrangler/nexo-local`. Não apague a pasta se quiser manter os registros. O comando recompila a aplicação a cada início. Antes da primeira atualização de uma base antiga, ele cria uma cópia de segurança local.

O servidor local escuta somente em 127.0.0.1. Não o exponha pela internet. O projeto exige login próprio e uma sessão válida para os dados de gestão. O acesso privado do Sites também tem a verificação externa da hospedagem. O login externo sozinho não abre o painel.

## Homologar os fluxos principais

| Caminho | Resultado esperado |
| --- | --- |
| Página inicial → Consultar Personalizado | O formulário coleta nome, contato, segmento, empresa e necessidades. O envio cria uma solicitação de teste. |
| Painel da plataforma → Comercial | A lista mostra os 100 pedidos mais recentes. Marque “Em contato” ou “Concluída”. Nenhuma mensagem é enviada. |
| Página inicial → Assinar por R$ 140/mês | Em outra janela privada, crie uma conta de cliente ou faça login. Preencha nome e segmento da empresa e confirme a simulação. O valor cobrado é zero. |
| Acessar minha empresa | A empresa começa vazia, com todos os 12 recursos de gestão ativos. IA segue sem consultas externas. Repetir a simulação mantém a mesma empresa para essa conta. |
| Entrar | Clientes acessam os espaços autorizados. O fundador vê o diretório, pesquisa empresas e responsáveis e abre os detalhes cadastrais. O acesso à operação do cliente exige autorização. |
| Personalização | O dono configura a própria loja, incluindo marca, cores, módulos e campos. Desativar preserva os dados e retira as permissões correspondentes da equipe. A duplicação de modelos é interna. |
| Acessos | Em um modelo interno ou como gestor da empresa, cadastre o nome e o e-mail de teste do colaborador. O link vale 24 horas e precisa ser aberto em uma janela com o e-mail correto. Aceite o convite após criar a conta ou entrar. O link é de uso único. |
| Continuar com Google | Para contas existentes, entre com senha e escolha Meu perfil → Vincular Google. O botão depende da [configuração do ambiente](docs/google.md). |
| Meu perfil | Altere seu nome e cargo. O e-mail de login é somente leitura. Nenhuma conta pode alterar o perfil pessoal de outra. |
| Esqueci minha senha ou Meu perfil → Enviar link de redefinição | Siga o link de uso único em até 15 minutos. Redefinir encerra todas as sessões da conta. |
| Tema | Escolha Claro ou Escuro no seletor do topo. A preferência fica no navegador. |
| Estoque → Dar entrada | Revise mercadorias manualmente ou importe o XML de uma NF-e. Confira saldo, custo e histórico. |
| Estoque → Etiquetas | Monte o lote, edite ou importe um modelo e imprima em A4 ou bobina. |
| Vendas → Fiados | Confira o saldo por cliente, filtre vencidos e registre um recebimento parcial ou integral. |
| Equipe → Perfis de acesso | O titular ativa o segundo login, cria operadores, limita ações e consulta o histórico. Guarde a senha de gestão separadamente. |
| Caixa | Cadastre e atribua caixas. Selecione o destino do suprimento ou a origem da sangria. Confira os saldos e fechamentos por caixa. |
| Configurações → Personalização | Escolha o modelo da empresa ou uma preferência por perfil. |
| Atendimento | Envie texto, foto, áudio ou gravação de tela no chat. A aba WhatsApp abre o contato salvo para confirmação externa. |
| Acessos → Suporte do fundador | Só o dono pode autorizar por 24 horas e encerrar antes. O fundador atualiza a lista em Empresas e clientes e abre a empresa com suporte. O acesso permite personalização e operação. O dono mantém o controle da equipe. |
| Painel da plataforma → Homologação | Execute os oito cenários em um modelo interno, registre cada resultado e exporte o JSON. A atividade recente registra as 15 últimas operações do fluxo principal. Não é um registro completo de auditoria. |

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
npm run typecheck
npm run lint
npm run test:unit
npm run test:db-config
npm run build
npm run test:hml
```

O último comando verifica login, recuperação com uma caixa de teste local, isolamento de empresas, convites, vendas, estoque, agenda, assinatura simulada e restauração de imagens e registros. Para conferir a variante PostgreSQL com Node.js e PostgreSQL 16 locais, veja o [roteiro de testes](docs/homologacao.md). Nenhuma suíte exige os dados da instalação hospedada.

Os testes do catálogo usam respostas simuladas. Para incluir uma consulta pública de exemplo na homologação, defina `LIZZO_TEST_CATALOG_ONLINE=1` antes de executar `npm run test:hml`.

## Antes de liberar para produção

- Mantenha produção e homologação em ambientes independentes. As empresas de um mesmo ambiente compartilham uma aplicação. O protótipo usa React, Vinext, Workers, D1 e R2. O arquivo `.openai/hosting.json` identifica a instalação de teste e não deve ser reutilizado como identidade de outra publicação.
- A configuração de inicialização `NEXO_HML_INIT=owner-private` é exclusiva da instalação protegida pelo titular no Sites. Remova-a após o cadastro inicial antes de ampliar o público. O modo `local-only` só é usado pelo servidor de loopback. Não publique esses modos como cadastro de administrador em um serviço aberto.
- Para login próprio em um domínio comum, configure hospedagem HTTPS e autenticação de produção. Remova a dependência da identidade da prévia privada nessa implantação, preserve as permissões no servidor e provisione os administradores de forma restrita. Verifique a posse do e-mail no cadastro, valide a entrega real da recuperação e implemente segundo fator para fundadores. Nesta versão, a senha usa scrypt com sal individual, o cookie é HttpOnly e as sessões vencem em oito horas. A revogação é conferida nas requisições e a tela revalida o acesso ao recuperar o foco e periodicamente.
- Torne públicos somente a página comercial e os pontos de cadastro, contato e login necessários. Revise a política de dados, o tratamento de contatos, os limites de uso e os registros de auditoria. Mantenha as páginas internas fora da indexação. A página inicial de homologação usa noindex. Na publicação comercial, configure domínio, indexação, sitemap e Search Console. A inclusão pelo Google não é automática.
- Para cobrança mensal real, substitua a simulação por um provedor com ambiente de testes. O servidor deve validar o valor, a assinatura dos eventos, a empresa e o identificador do pagamento. Teste aprovação, repetição de notificações, falha, cancelamento, estorno e renovação antes de liberar acesso por cobrança. Trate o pagamento da mensalidade da plataforma separadamente das vendas de cada empresa.
- Valide emissão fiscal com o responsável contábil e os ambientes de teste adequados. O Pix do caixa depende de uma [conta integrada e selecionada pela empresa](docs/frente-caixa.md#6-pix-por-empresa). Os outros meios exigem conferência do operador. Não há emissão fiscal nem envio a um assistente de IA nesta versão.
- Teste várias empresas simultâneas com o volume esperado, pagine consultas e agregue relatórios no servidor antes de aumentar a carga. A interface ainda carrega os registros autorizados da empresa em cada atualização. Configure alertas, cópias de banco e imagens, ensaio de recuperação real e reversão de implantação. O teste de restauração local não comprova recuperação da hospedagem.
- Faça um piloto com uma empresa e libere as seguintes após conferir isolamento, saldos, estoque, acessos e restauração. Uma indisponibilidade na infraestrutura compartilhada pode afetar várias empresas.
