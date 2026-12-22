# Lizzo online com Netlify, GitHub e Supabase

O objetivo é ter uma **homologação compartilhada** que funcione com os computadores dos desenvolvedores desligados. O GitHub guarda o código. A Netlify publica as páginas e executa a API do Next.js. O Supabase hospeda o PostgreSQL. O navegador fala com a API do Lizzo, que verifica o login, a empresa e as permissões antes de acessar os dados.

| O que muda | Como chega aos usuários |
| --- | --- |
| Código na branch conectada | A Netlify faz um novo build e publica quando ele passa. |
| Uma venda, um cliente ou um módulo | A API grava no banco e a próxima consulta já traz a mudança. Outra aba pode precisar de uma atualização. |
| Tabelas e colunas | Aplique uma migração revisada no banco de homologação. O deploy não executa SQL automaticamente. |
| Senha do banco ou variável da Netlify | Atualize o segredo e faça outro deploy. |

## 1. Escolha a instalação correta

| Para que serve | Banco e login | Como iniciar |
| --- | --- | --- |
| Teste local independente | D1, R2 e login local | `npm run homologar` |
| Homologação na Netlify | PostgreSQL no esquema `lizzo_app` e login próprio do Lizzo | Este guia e o [netlify.toml](../../netlify.toml) |
| Estudo da modelagem normalizada | 26 tabelas em `lizzo` e `lizzo_private` com Supabase Auth | [Modelo alternativo](../README.md) |

**Para colocar a versão atual no ar, siga apenas este guia.** O esquema `lizzo_app` tem 12 tabelas compatíveis com as operações atuais, incluindo as imagens de até 4 MB. Se o modelo de 26 tabelas já existir, ele permanece separado. Campos variáveis de empresas e registros continuam em JSON serializado. Nenhum usuário, arquivo ou registro local será enviado ao Supabase automaticamente.

## 2. Prepare o banco de homologação

1. Crie um projeto de testes no [painel do Supabase](https://supabase.com/dashboard). Use um projeto separado de qualquer banco de clientes. Abra **SQL Editor → New query** com a conta responsável pelo projeto.
2. Copie o conteúdo inteiro de [01_instalar.sql](01_instalar.sql) para **uma consulta nova** e execute. Confira no resultado se `tabelas`, `com_rls` e `politicas` mostram **12 | 12 | 12**. A instalação cria o esquema privado e o papel de servidor. Se já existirem, o script apenas confere a estrutura. Mantenha o esquema `lizzo_app` fora da Data API.
3. Em nova consulta, execute [02_senha.sql](02_senha.sql) uma vez. Guarde o valor da coluna `senha_lizzo_server` no gerenciador de senhas. Executar novamente troca a senha. Nesse caso, atualize as configurações e faça novo deploy.
4. Em **Connect**, abra **Transaction pooler** e escolha a URI do pooler compartilhado na porta `6543`. Mantenha referência, host e banco indicados pelo painel. Troque `postgres.` no nome de usuário por `lizzo_server.` e use a senha que acabou de gerar. O formato com valores fictícios é este.

```text
postgresql://lizzo_server.REFERENCIA:SENHA@HOST_DO_POOLER:6543/postgres
```

Use essa URI sem parâmetros no fim. A aplicação valida o certificado TLS das conexões remotas. Não use a chave de API do Supabase, a senha do usuário administrador do banco ou a senha de uma conta do Lizzo. A URI é um segredo de servidor. Não compartilhe no chat, em capturas de tela ou no Git.

### Se a consulta anterior retornou 42P01 em accounts

Uma consulta que procura apenas `accounts` fora do esquema correto pode falhar mesmo com a tabela `lizzo_app.accounts` já criada. Descarte o texto antigo do editor e abra uma nova consulta com o primeiro arquivo atualizado. Ele identifica todas as tabelas pelo nome completo e ativa a RLS explicitamente. Se retornar **12 | 12 | 12**, prossiga para o segundo arquivo apenas se ainda não gerou a senha. Se indicar instalação incompleta, pare e verifique a mensagem. Não apague as tabelas.

## 3. Crie o titular e confira a conexão

Na raiz do repositório com Node.js 24 e npm, execute estes dois comandos uma vez.

```bash
npm run install:ci
npm run supabase:admin
```

Informe o e-mail e a senha do titular no terminal. O script roda offline e oculta a senha. Copie o bloco SQL gerado, de `begin` até `commit`, para o SQL Editor do mesmo projeto e execute antes de abrir o site. O bloco contém informações privadas, incluindo o hash da senha. Não salve esse bloco no repositório. O servidor web não pode conceder a função de titular. Não há cadastro inicial de administrador pela internet.

Para verificar a instalação, copie o [modelo das variáveis](../../.env.example) para `.env.lizzo.local` na raiz, pelo VS Code. Coloque a URI completa depois de `LIZZO_DATABASE_URL=`. O arquivo local é ignorado pelo Git. Confira a conexão com este comando.

```bash
npm run supabase:check
```

O resultado esperado é a confirmação das 12 tabelas, dos privilégios e do titular. O diagnóstico é somente leitura. Se o certificado exigir uma autoridade adicional, obtenha o certificado oficial do provedor e configure `LIZZO_DATABASE_CA` em PEM com quebras representadas por `\n`. Nunca desative a validação TLS. Se a conexão falhar, confira o host, a porta, a senha, a referência depois de `lizzo_server.` e se o projeto está ativo.

## 4. Conecte a Netlify ao GitHub

1. Na [Netlify](https://app.netlify.com/), use **Add new project → Import an existing project → GitHub**. Autorize somente o repositório [Sistema-gerenciamento-financeiro](https://github.com/joaopedro-s-eng/Sistema-gerenciamento-financeiro). Se já estiver conectado, abra a configuração existente.
2. Use um site exclusivo para homologação. Escolha `main` para atualizar a cada alteração aprovada nessa branch. A raiz do repositório é o diretório base. O arquivo de configuração define Node 24, comando `npm run build:netlify` e diretório de publicação `.next`. Mantenha a integração automática de Next.js da Netlify.
3. Em **Environment variables**, adicione `LIZZO_DATABASE_URL` e cole somente a URI, sem o nome da variável. Marque como segredo. Inclua o escopo **Functions** e limite o valor ao contexto **Production** deste site de homologação. Aqui “Production” é o nome da publicação principal na Netlify. Não dê a previews de pull requests acesso ao banco compartilhado. Se seu plano não separar contextos, desative os previews com código não revisado e use projetos independentes.
4. Inicie o deploy. Se o primeiro deploy já ocorreu, dispare um novo após configurar o segredo. Confira o resultado em **Deploys** e abra a URL HTTPS fornecida pela Netlify.
5. Abra `/administracao` e entre com a conta criada no passo 3. Crie uma empresa fictícia. Em **Acessos**, gere um convite para o colega com o e-mail correto e os módulos necessários. Ele usa o link na mesma hospedagem. Não compartilhe credenciais de titular ou de banco.

Um repositório privado não torna a URL publicada privada. Use somente dados fictícios. Para limitar inclusive o acesso à página inicial e ao cadastro simulado, ative a proteção do site disponível no provedor antes de divulgar o endereço. Em um repositório compartilhado, restrinja quem pode alterar a branch publicada. Código de servidor aprovado para deploy pode acessar os segredos daquele ambiente.

## 5. Como validar e desfazer mudanças

- Entre em navegadores diferentes, registre um produto e atualize a outra sessão autorizada. Confira também uma empresa sem acesso. Desligue o computador local e repita pela URL online.
- Faça uma alteração pequena em uma branch, peça revisão e incorpore à `main`. Verifique o commit em **Deploys** e se o produto continua no banco após o deploy.
- Um rollback da Netlify reverte o código publicado. A restauração do PostgreSQL exige um plano de backup próprio. Mantenha mudanças de banco compatíveis com os dois builds durante a transição.
- Para um teste automatizado sem credenciais de nuvem em Linux com PostgreSQL 16 e `pg_virtualenv`, execute `npm run test:netlify`. Ele compila o projeto, cria um banco descartável, testa as rotas e remove o ambiente. Para inspecionar o build manualmente, `npm run build:netlify` e `npm run start:netlify` usam a porta 3000. Se configurar a URI remota nesse modo manual, as operações atingem a homologação compartilhada.

### Limites antes de vender

O login ainda é próprio, sem recuperação por e-mail, MFA ou verificação de endereço. A API restringe cada empresa. As políticas RLS do esquema privado autorizam o papel do servidor para todas as empresas, por isso a URI nunca pode chegar ao cliente. As imagens pequenas consomem espaço no PostgreSQL. Avalie armazenamento privado de objetos e migração de arquivos quando o volume crescer. Não há edição em tempo real entre abas, cobrança bancária ou emissão fiscal real.

Antes de colocar clientes reais, separe produção e homologação com sites, bancos e segredos diferentes. Revise controles de acesso, backups, restauração, alertas, limites de gasto e regras de cadastro. O Supabase gratuito pode pausar projetos com pouca atividade por sete dias.

Referências oficiais de [conexão do Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres), [pausa de projetos](https://supabase.com/docs/guides/platform/free-project-pausing), [Next.js na Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), [deploy pelo Git](https://docs.netlify.com/deploy/create-deploys/) e [segredos das funções](https://docs.netlify.com/build/functions/environment-variables/).

## Diagnóstico de login na Netlify

A tela de entrada confere a conexão e a leitura das tabelas antes de enviar a senha. Uma resposta `ready: true` no GET de `/api/auth` confirma a leitura pelo servidor. O teste não valida a senha do titular e não cria empresas. O primeiro acesso bem-sucedido do titular cria a empresa de demonstração se a lista estiver vazia.

| Referência na tela | O que conferir |
|---|---|
| LZ01 | A variável LIZZO_DATABASE_URL está ausente no ambiente das funções. |
| LZ02 | Revise o formato da URI, usuário restrito, host e porta. |
| LZ03 | Revise o certificado TLS. Para o pooler compartilhado do Supabase, o servidor inclui a CA pública de 2021, válida até abril de 2031. LIZZO_DATABASE_CA é opcional nesse caso. Se preenchida, tem prioridade. |
| LZ04 | O banco recusou as credenciais de conexão do servidor. Confira a senha do papel lizzo_server na URI. |
| LZ05 | Confira esquema, tabelas e permissões com 01_instalar.sql. |
| LZ06 | Confira se o projeto está ativo, a região e o limite do pool de conexões. |
| LZ07 | Falha interna sem classificação. Confira os logs da função na Netlify. |

Alterações nas variáveis da Netlify exigem outro deploy. Não envie certificados junto com senhas em capturas. O arquivo do VS Code é local e não é enviado para a Netlify pelo Git.

### Trocar a senha do titular

No terminal da raiz do projeto, rode `npm run supabase:redefinir`. Digite o e-mail atual do titular e uma nova senha exclusiva. Esse comando gera SQL offline e não altera a conta sozinho. Cole o bloco de `begin` até `commit` no SQL Editor do projeto de homologação e execute uma vez. O script confere o e-mail, preserva empresas e registros, substitui a senha e encerra as sessões do titular. Não compartilhe o SQL gerado. A senha do servidor PostgreSQL permanece a mesma.
