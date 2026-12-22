# Lizzo | Gestão empresarial

Lizzo é um sistema de gestão empresarial modular e multiempresa. Cada negócio tem seus próprios dados, usuários e permissões, com módulos de vendas, estoque, financeiro, agenda e logística. Repositório de homologação para testes e desenvolvimento em equipe.

**Versão de homologação.** O sistema roda localmente com login próprio, banco de testes e imagens locais. O [modelo para o Supabase](supabase/README.md) é independente e opcional. A assinatura de R$ 140 é simulada. Não há cobrança, emissão de notas, envio de e-mail ou uso de IA real nesta versão. Use dados fictícios.

## Como rodar localmente

É preciso ter acesso ao repositório, Git, Node.js 24 e npm. Cada pessoa usa sua própria conta do GitHub. Com a chave SSH configurada, execute no terminal os comandos abaixo.

```bash
git clone git@github.com:joaopedro-s-eng/Sistema-gerenciamento-financeiro.git
cd Sistema-gerenciamento-financeiro
code Lizzo.code-workspace
npm run homologar
```

Caso prefira HTTPS, use [o endereço do repositório](https://github.com/joaopedro-s-eng/Sistema-gerenciamento-financeiro.git) no comando de clonagem. Se o comando `code` estiver indisponível, abra a pasta clonada pelo menu **Arquivo → Abrir Pasta** do VS Code. Quem já tem o código pode começar diretamente por `npm run homologar` na raiz.

1. Aguarde a instalação, a compilação e a criação do banco local. Abra [a página inicial](http://127.0.0.1:5194/).
2. Em [Administração](http://127.0.0.1:5194/administracao), crie o primeiro titular com e-mail de teste e senha exclusiva de 12 a 128 caracteres. Cada instalação aceita um titular. Após o cadastro, essa opção fecha. Ainda não há recuperação de senha por e-mail.
3. Em outro perfil do navegador, abra a [assinatura simulada](http://127.0.0.1:5194/assinar) para criar uma empresa cliente ou use o convite gerado em **Acessos**. Volte por [Entrar](http://127.0.0.1:5194/entrar).
4. Pare com Ctrl+C. Após alterar o código, execute `npm run build` e depois `npm run homologar`. Se a porta 5194 estiver ocupada, pare a outra instância local primeiro.

O banco e as imagens ficam em `.wrangler/nexo-local`. Esse nome foi mantido por compatibilidade. A pasta é ignorada pelo Git. Cada clone começa com seus próprios usuários e dados. A prévia privada tem uma camada adicional de autenticação e não é compartilhada pelo GitHub. Mantenha o modo local restrito ao endereço de loopback.

## Como colaborar

O proprietário pode abrir **Settings → Collaborators → Add people** e convidar a conta GitHub do colega. Após aceitar o convite, o colaborador consegue clonar e enviar alterações. Consulte as [permissões de repositório pessoal](https://docs.github.com/pt/account-and-profile/reference/permission-levels-for-a-personal-account-repository). O convite para o código é separado dos usuários do Lizzo e do acesso ao Supabase.

Para cada mudança, atualize a base e abra uma branch. Um exemplo para alterar a agenda segue abaixo.

```bash
git switch main
git pull --ff-only
git switch -c melhoria/agenda
# Edite o código e rode os testes antes do commit.
git status --short
git add -p
git commit -m "Ajusta a validação da agenda"
git push -u origin melhoria/agenda
```

Adicione arquivos novos pelo nome, revise o diff e abra um pull request para a outra pessoa conferir. Nunca envie senhas, arquivos de ambiente, chaves, certificados, dumps ou dados reais ao Git. Para reproduzir um erro, informe o commit, o perfil usado, o módulo, os passos, o resultado esperado e o observado.

## Onde fica cada parte

| Parte | Código |
| --- | --- |
| Página comercial, planos e login | [Página inicial](app/landing.tsx), [assinatura](app/commercial.tsx), [entrada](app/login.tsx) |
| Administração e operação | [Painel](app/admin.tsx), [área de trabalho](app/workspace.tsx), [módulos e segmentos](lib/business.ts) |
| Servidor e autenticação | [API](app/api/route.ts), [login e sessão](lib/auth.ts), [cadastro comercial](app/api/comercial/route.ts) |
| Banco atual | [Drizzle e D1](db/schema.ts), [migrações SQLite](drizzle/), imagens no R2 |
| Futuro banco PostgreSQL | [Guia de modelagem e instalação](supabase/README.md), [migração](supabase/migrations/20261222000100_lizzo.sql) |
| Homologação | [Cenários manuais](lib/homologacao.ts), [testes de operações](tests/operations.mjs) |

A aplicação usa TypeScript, React, Vinext, Vite e Cloudflare Workers. O mesmo código atende várias empresas. O titular configura marca e módulos. A conta de cliente acessa suas empresas e cada colaborador recebe as permissões definidas no convite.

## Roteiro em dupla

No mesmo computador, use dois perfis de navegador para separar as sessões. Em máquinas diferentes, cada pessoa pode repetir o roteiro na própria cópia. Para testar juntos sobre os mesmos dados será preciso um ambiente compartilhado de homologação com acesso individual.

1. O titular cria uma barbearia A e uma loja B. Na loja, cadastra um produto chamado “Somente B”.
2. Convide um colaborador só para a agenda de A. Entre com essa identidade no segundo perfil. A loja B, o produto e os dados financeiros devem ficar indisponíveis.
3. Tente marcar o mesmo horário duas vezes para o mesmo profissional. Confirme a recusa do conflito.
4. Desative e reative a agenda. Confira a preservação dos registros. Revogue o acesso e recarregue a sessão do colaborador.
5. Registre o resultado na tela de homologação. Compartilhe apenas evidências com dados fictícios.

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

## Testes reproduzíveis

Na pasta do projeto com as dependências instaladas, execute uma linha por vez.

```sh
npx tsc --noEmit --noUnusedLocals
npm run build
npm run test:hml
```

O último comando cria bancos temporários em portas de loopback, aplica as migrações e testa cadastro, senha inválida, logout, convites, restrições de acesso, operações financeiras e de estoque, agendas, duplicação, formulários, assinatura simulada e restauração de uma cópia local com imagens. O teste usa empresas e identidades fictícias. Não acessa a instalação hospedada.

Para testar o modelo PostgreSQL opcional em Debian ou Ubuntu, com PostgreSQL 16 e `pg_virtualenv` disponíveis, rode `bash tests/postgres/check.sh`. Esse teste usa um banco descartável e identidades simuladas.

## Antes de liberar para produção

- Mantenha produção e homologação em ambientes independentes. As empresas de um mesmo ambiente compartilham uma aplicação. O protótipo usa React, Vinext, Workers, D1 e R2. O arquivo `.openai/hosting.json` do repositório contém apenas os nomes dos recursos locais. Uma publicação separada precisa da própria configuração de hospedagem.
- A configuração de inicialização `NEXO_HML_INIT=owner-private` é exclusiva da instalação protegida pelo titular no Sites. Remova-a após o cadastro inicial antes de ampliar o público. O modo `local-only` só é usado pelo servidor de loopback. Não publique esses modos como cadastro de administrador em um serviço aberto.
- Para login próprio em um domínio comum, configure hospedagem HTTPS e autenticação de produção. Remova a dependência da identidade da prévia privada nessa implantação, preserve as permissões no servidor e provisione os administradores de forma restrita. Inclua verificação de e-mail, recuperação de senha e segundo fator para fundadores. Nesta versão, a senha usa scrypt com sal individual, o cookie é HttpOnly e as sessões vencem em oito horas. A revogação é conferida nas requisições e a tela revalida o acesso ao recuperar o foco e periodicamente.
- Torne públicos somente a página comercial e os pontos de cadastro, contato e login necessários. Revise a política de dados, o tratamento de contatos, os limites de uso e os registros de auditoria. Mantenha as páginas internas fora da indexação. A página inicial de homologação usa noindex. Na publicação comercial, configure domínio, indexação, sitemap e Search Console. A inclusão pelo Google não é automática.
- Para cobrança mensal real, substitua a simulação por um provedor com ambiente de testes. O servidor deve validar o valor, a assinatura dos eventos, a empresa e o identificador do pagamento. Teste aprovação, repetição de notificações, falha, cancelamento, estorno e renovação antes de liberar acesso por cobrança. Trate o pagamento da mensalidade da plataforma separadamente das vendas de cada empresa.
- Valide emissão fiscal com o responsável contábil e os ambientes de teste adequados. O financeiro registra operações manuais. Não há confirmação bancária, emissão fiscal nem envio a um assistente de IA nesta versão.
- Teste várias empresas simultâneas com o volume esperado, pagine consultas e agregue relatórios no servidor antes de aumentar a carga. A interface ainda carrega os registros autorizados da empresa em cada atualização. Configure alertas, cópias de banco e imagens, ensaio de recuperação real e reversão de implantação. O teste de restauração local não comprova recuperação da hospedagem.
- Faça um piloto com uma empresa e libere as seguintes após conferir isolamento, saldos, estoque, acessos e restauração. Uma indisponibilidade na infraestrutura compartilhada pode afetar várias empresas.

## Direitos e componentes de terceiros

O código original deste repositório ainda não tem uma licença pública de distribuição. Para uso comercial, os participantes devem combinar por escrito autoria, direitos sobre contribuições e permissões de uso e redistribuição. As dependências e os componentes de terceiros conservam suas próprias licenças. Consulte o [arquivo de dependências](package-lock.json) e os avisos de [shadcn](vendor/shadcn-tailwind-4.13.0.LICENSE.md) e do [plugin de desenvolvimento](scripts/vite/sites-vite-plugin.LICENSE).
