# Lizzo online com Netlify, GitHub e Supabase

O objetivo é ter uma **homologação compartilhada** que funcione com os computadores dos desenvolvedores desligados. O GitHub guarda o código. A Netlify publica as páginas e executa a API do Next.js. O Supabase hospeda o PostgreSQL. O navegador fala com a API do Lizzo, que verifica o login, a empresa e as permissões antes de acessar os dados.

| O que muda | Como chega aos usuários |
| --- | --- |
| Código na branch conectada | A Netlify faz um novo build e publica quando ele passa. |
| Uma venda, um cliente ou um módulo | A API grava no banco e a próxima consulta já traz a mudança. Outra aba pode precisar de uma atualização. |
| Tabelas e colunas | Aplique uma migração revisada no banco de homologação. O deploy não executa SQL automaticamente. |
| Senha do banco ou variável da Netlify | Atualize o segredo e faça outro deploy. |

Com o banco instalado, use o [manual de consultas e manutenção](../../docs/consultas-supabase.md) para localizar empresas e contas, conferir movimentações e diagnosticar a instalação pelo SQL Editor.

## 1. Escolha a instalação correta

| Para que serve | Banco e login | Como iniciar |
| --- | --- | --- |
| Teste local independente | D1, R2 e login local | `npm run homologar` |
| Homologação na Netlify | PostgreSQL no esquema `lizzo_app` e login próprio do Lizzo | Este guia e o [netlify.toml](../../netlify.toml) |
| Estudo da modelagem normalizada | 26 tabelas em `lizzo` e `lizzo_private` com Supabase Auth | [Modelo alternativo](../README.md) |

**Para colocar a versão atual no ar, siga apenas este guia.** Após a etapa 05, o esquema `lizzo_app` tem 13 tabelas compatíveis com as operações atuais, incluindo as imagens de até 4 MB. Se o modelo de 26 tabelas já existir, ele permanece separado. Campos variáveis de empresas e registros continuam em JSON serializado. Nenhum usuário, arquivo ou registro local será enviado ao Supabase automaticamente.

## 2. Prepare o banco de homologação

**Se o banco já tem titular**, preserve a senha e a conta. Faça backup. Aplique somente as etapas pendentes, em consultas separadas, na ordem [03_perfis.sql](03_perfis.sql), [04_recuperacao.sql](04_recuperacao.sql), [05_google.sql](05_google.sql) e [06_midias_atendimento.sql](06_midias_atendimento.sql). Confira o [roteiro de implantação e reversão](../../docs/homologacao.md). Um deploy não aplica SQL.

Depois da instalação ou atualização, aplique [07_whatsapp.sql](07_whatsapp.sql) para a caixa de entrada da plataforma. Esta tabela adicional guarda as mensagens e a conexão do WhatsApp. A etapa habilita acesso para o papel de servidor e ativa RLS. Veja [configuração da Meta](../../docs/central-atendimento.md).

A etapa 06 amplia os tipos de arquivo permitidos em `lizzo_app.images` para gravações de áudio e vídeo WebM e MP4. Mantém o limite de 4 MB e os formatos de imagem. O instalador 01 atualizado já inclui essa mudança. Perfis de acesso, históricos e caixas utilizam registros de `entries` e não exigem novas tabelas. Consulte [perfis e caixas](../../docs/perfis-caixas.md) e [atendimento](../../docs/central-atendimento.md).

### Instalação nova

1. Crie um projeto de testes no [painel do Supabase](https://supabase.com/dashboard). Use um projeto separado de qualquer banco de clientes. Abra **SQL Editor → New query** com a conta responsável pelo projeto.
2. Copie o conteúdo inteiro de [01_instalar.sql](01_instalar.sql) para **uma consulta nova** e execute. Confira no resultado se `tabelas`, `com_rls` e `politicas` mostram **12 | 12 | 12** na instalação inicial. Após aplicar a etapa 05, a conferência mostra **13 | 13 | 13**. A instalação cria o esquema privado e o papel de servidor. Se já existirem, o script apenas confere a estrutura. Mantenha o esquema `lizzo_app` fora da Data API.
3. Em nova consulta, execute [02_senha.sql](02_senha.sql) uma vez. Guarde o valor da coluna `senha_lizzo_server` no gerenciador de senhas. Executar novamente troca a senha. Nesse caso, atualize as configurações e faça novo deploy.
4. Execute [03_perfis.sql](03_perfis.sql), [04_recuperacao.sql](04_recuperacao.sql) e [05_google.sql](05_google.sql) nessa ordem, em consultas separadas. Verifique a conclusão sem erros.
5. Em **Connect**, abra **Transaction pooler** e escolha a URI do pooler compartilhado na porta `6543`. Mantenha referência, host e banco indicados pelo painel. Troque `postgres.` no nome de usuário por `lizzo_server.` e use a senha que acabou de gerar. O formato com valores fictícios é este.

```text
postgresql://lizzo_server.REFERENCIA:SENHA@HOST_DO_POOLER:6543/postgres
```

Use essa URI sem parâmetros no fim. A aplicação valida o certificado TLS das conexões remotas. Não use a chave de API do Supabase, a senha do usuário administrador do banco ou a senha de uma conta do Lizzo. A URI é um segredo de servidor. Não compartilhe no chat, em capturas de tela ou no Git.

### Se a consulta anterior retornou 42P01 em accounts

Uma consulta que procura apenas `accounts` fora do esquema correto pode falhar mesmo com a tabela `lizzo_app.accounts` já criada. Descarte o texto antigo do editor e abra uma nova consulta com o primeiro arquivo atualizado. Ele identifica todas as tabelas pelo nome completo e ativa a RLS explicitamente. Se retornar **12 | 12 | 12**, prossiga para o segundo arquivo apenas se ainda não gerou a senha. Se indicar instalação incompleta, pare e verifique a mensagem. Não apague as tabelas.

### Contas e fundadores

Em uma instalação anterior à etapa 08, aplique [08_segundo_fundador.sql](08_segundo_fundador.sql). O instalador 01 atual já inclui a segunda vaga. Em todas as instalações, execute [09_contas_painel.sql](09_contas_painel.sql) em uma nova consulta antes de publicar esta versão. O arquivo preserva as contas e senhas, registra o criador das novas contas e habilita múltiplos fundadores. A consulta final informa a quantidade de fundadores, que pode ser zero em uma instalação nova.

A etapa 09 mantém o papel `lizzo_server` sem escrita direta em `stage_admin`. A função privada `lizzo_app.provision_account` só pode ser chamada pela aplicação com o papel do servidor ou por um administrador do banco. Mantenha o esquema fora da Data API. Com a conexão configurada, confirme a mensagem **Cadastro de contas pelo painel disponível** em `npm run supabase:check`.

Com o titular criado, use **Administração → Contas → Nova conta**. Confira o [fluxo de criação, troca inicial e autorização de suporte](../../docs/segundo-fundador.md). O comando opcional `npm run supabase:fundador` continua restrito à segunda vaga livre.

## 3. Crie o primeiro titular e confira a conexão

Somente se ainda não houver titular, na raiz do repositório com Node.js 24 e npm, execute estes dois comandos uma vez.

```bash
npm run install:ci
npm run supabase:admin
```

Informe o e-mail e a senha do titular no terminal. O script roda offline e oculta a senha. Copie o bloco SQL gerado, de `begin` até `commit`, para o SQL Editor do mesmo projeto e execute antes de abrir o site. O bloco contém informações privadas, incluindo o hash da senha. Não salve esse bloco no repositório. O servidor web não pode conceder a função de titular. Não há cadastro inicial de administrador pela internet.

Para verificar a instalação, copie o [modelo das variáveis](../../.env.example) para `.env.lizzo.local` na raiz, pelo VS Code. Coloque a URI completa depois de `LIZZO_DATABASE_URL=`. O arquivo local é ignorado pelo Git. Confira a conexão com este comando.

```bash
npm run supabase:check
```

O diagnóstico reconhece 13 tabelas após a etapa 05 e avisa se a etapa 07 estiver pendente. Após a etapa 07, confira 14 tabelas, os privilégios e o titular. A etapa 06 altera os tipos de mídia aceitos e não acrescenta tabelas. O diagnóstico é somente leitura. Se o certificado exigir uma autoridade adicional, obtenha o certificado oficial do provedor e configure `LIZZO_DATABASE_CA` em PEM com quebras representadas por `\n`. Nunca desative a validação TLS. Se a conexão falhar, confira o host, a porta, a senha, a referência depois de `lizzo_server.` e se o projeto está ativo.

## 4. Conecte a Netlify ao GitHub

1. Na [Netlify](https://app.netlify.com/), use **Add new project → Import an existing project → GitHub**. Autorize somente o repositório [Sistema-gerenciamento-financeiro](https://github.com/joaopedro-s-eng/Sistema-gerenciamento-financeiro). Se já estiver conectado, abra a configuração existente.
2. Use um site exclusivo para homologação. Escolha `main` para atualizar a cada alteração aprovada nessa branch. A raiz do repositório é o diretório base. O arquivo de configuração define Node 24, comando `npm run build:netlify` e diretório de publicação `.next`. Mantenha a integração automática de Next.js da Netlify.
3. Em **Environment variables**, adicione `LIZZO_DATABASE_URL` e cole somente a URI, sem o nome da variável. Marque como segredo. Inclua o escopo **Functions** e limite o valor ao contexto **Production** deste site de homologação. Aqui “Production” é o nome da publicação principal na Netlify. Não dê a previews de pull requests acesso ao banco compartilhado. Se seu plano não separar contextos, desative os previews com código não revisado e use projetos independentes.
4. Configure também o [envio de recuperação por e-mail](../../docs/recuperacao.md) e, para ativar **Continuar com Google**, siga o [guia do Google](../../docs/google.md). Inicie o deploy e confira o resultado em **Deploys**. Alterações de ambiente só entram na próxima publicação.
5. Abra `/administracao` e entre com a conta do passo 3. Confira Empresas e clientes. Em Modelos internos, crie um modelo de teste para o colega e use Acessos com o e-mail de teste e os módulos necessários. O link deve ser aberto na mesma hospedagem. Não compartilhe credenciais de titular ou de banco.

Um repositório privado não torna a URL publicada privada. Use somente dados fictícios. Para limitar inclusive o acesso à página inicial e ao cadastro simulado, ative a proteção do site disponível no provedor antes de divulgar o endereço. Em um repositório compartilhado, restrinja quem pode alterar a branch publicada. Código de servidor aprovado para deploy pode acessar os segredos daquele ambiente.

## 5. Como validar e desfazer mudanças

- Entre em navegadores diferentes, registre um produto e atualize a outra sessão autorizada. Confira também uma empresa sem acesso. Desligue o computador local e repita pela URL online.
- Faça uma alteração pequena em uma branch, peça revisão e incorpore à `main`. Verifique o commit em **Deploys** e se o produto continua no banco após o deploy.
- Um rollback da Netlify reverte o código publicado. A restauração do PostgreSQL exige um plano de backup próprio. Mantenha mudanças de banco compatíveis com os dois builds durante a transição.
- Para um teste automatizado sem credenciais de nuvem em Linux com PostgreSQL 16 e `pg_virtualenv`, execute `npm run test:netlify`. Ele compila o projeto, cria um banco descartável, testa as rotas e remove o ambiente. Para inspecionar o build manualmente, `npm run build:netlify` e `npm run start:netlify` usam a porta 3000. Se configurar a URI remota nesse modo manual, as operações atingem a homologação compartilhada.

### Limites antes de vender

O login é próprio. A recuperação exige um remetente configurado. Ainda faltam MFA e verificação do e-mail no cadastro. As políticas RLS do esquema privado autorizam o papel do servidor para todas as empresas. O isolamento entre elas depende da API. A URI deve permanecer no servidor. As imagens consomem espaço no PostgreSQL. Ainda não há edição em tempo real entre abas, cobrança ou emissão fiscal real.

Antes de colocar clientes reais, separe produção e homologação com sites, bancos e segredos diferentes. Revise controles de acesso, backups, restauração, alertas, limites de gasto e regras de cadastro. O Supabase gratuito pode pausar projetos com pouca atividade por sete dias.

Referências oficiais de [conexão do Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres), [pausa de projetos](https://supabase.com/docs/guides/platform/free-project-pausing), [Next.js na Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), [deploy pelo Git](https://docs.netlify.com/deploy/create-deploys/) e [segredos das funções](https://docs.netlify.com/build/functions/environment-variables/).

## Diagnóstico de login na Netlify

A entrada verifica a conexão e a leitura das tabelas. `ready: true` no GET de `/api/auth` não valida a senha, o remetente nem a entrega de e-mail. O primeiro login do fundador exibe o diretório sem criar uma empresa. A primeira abertura do ambiente interno cria os registros fictícios.

| Referência na tela | O que conferir |
|---|---|
| LZ01 | A variável LIZZO_DATABASE_URL está ausente no ambiente das funções. |
| LZ02 | Revise o formato da URI, usuário restrito, host e porta. |
| LZ03 | Revise o certificado TLS. Para o pooler compartilhado do Supabase, o servidor inclui a CA pública de 2021, válida até abril de 2031. LIZZO_DATABASE_CA é opcional nesse caso. Se preenchida, tem prioridade. |
| LZ04 | O banco recusou as credenciais de conexão do servidor. Confira a senha do papel lizzo_server na URI. |
| LZ05 | Confira a instalação inicial e as migrações 03, 04 e 05, as mídias da etapa 06 e a caixa de entrada da etapa 07. Use `npm run supabase:check` para verificar conexão e privilégios. |
| LZ06 | Confira se o projeto está ativo, a região e o limite do pool de conexões. |
| LZ07 | Falha interna sem classificação. Confira os logs da função na Netlify. |

Alterações nas variáveis da Netlify exigem outro deploy. Não envie certificados junto com senhas em capturas. O arquivo do VS Code é local e não é enviado para a Netlify pelo Git.

### Recuperar acesso

O fundador e os clientes usam **Esqueci minha senha** ou **Meu perfil → Enviar link de redefinição**. O comando de cadastro inicial não é um mecanismo de recuperação. Consulte o [guia de e-mail e teste](../../docs/recuperacao.md). A senha de conexão do PostgreSQL é independente.
