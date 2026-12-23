# Entrar no Lizzo com Google

O login com e-mail e senha continua disponível. O Google é opcional e usa o Supabase Auth. O Lizzo mantém a sessão, os vínculos com empresas e a identificação do administrador. Nenhuma conta existente é vinculada só por ter o mesmo e-mail.

## Se o provedor Google já está habilitado

1. Faça backup do banco de homologação. Se o login atual já funciona, confira se [03_perfis.sql](../supabase/servidor/03_perfis.sql) e [04_recuperacao.sql](../supabase/servidor/04_recuperacao.sql) já foram aplicados, nessa ordem. Execute apenas o que faltar. Em seguida, numa consulta nova do SQL Editor, execute [05_google.sql](../supabase/servidor/05_google.sql) inteiro. **Não repita a geração da senha do banco nem o cadastro do titular.** Para uma instalação do zero, siga o [guia do servidor](../supabase/servidor/README.md).
2. No Supabase, em **Authentication → URL Configuration**, preencha **Site URL** com a origem HTTPS do Lizzo, sem caminho ou barra final. Nos exemplos abaixo, substitua `https://gestao.example` pelo endereço público do seu site. Adicione o retorno completo do Lizzo em **Redirect URLs**.
3. Configure as três variáveis de servidor abaixo. Mantenha a conexão PostgreSQL atual. Na Netlify use **Environment variables**, contexto **Production** e inclua **Functions**. Não copie configurações do banco para previews. Alterações de ambiente entram no próximo deploy.
4. Depois da revisão, publique o código e confira o login com senha antes de vincular o Google. Teste com duas contas de homologação independentes. O deploy não aplica SQL.

| Onde configurar | Qual endereço usar |
| --- | --- |
| Cliente OAuth Web no Google Cloud → URIs de redirecionamento autorizados | Copie a **Callback URL** do provedor Google no Supabase. O padrão é `https://<referencia-do-projeto>.supabase.co/auth/v1/callback`. |
| Supabase → Redirect URLs para a Netlify | Acrescente `/api/auth/google/callback` à origem do site. Exemplo em homologação — `https://gestao.example/api/auth/google/callback`. |
| Supabase de desenvolvimento → Redirect URLs para D1 local | `http://127.0.0.1:5194/api/auth/google/callback` |

O Google retorna ao Supabase. Depois o Supabase devolve um código ao Lizzo. Use o mesmo domínio durante todo o teste. Evite curingas na lista de retornos. Se o app Google estiver em teste, a conta escolhida precisa estar entre os usuários permitidos. Consulte a [configuração do Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) e os [redirecionamentos do Supabase](https://supabase.com/docs/guides/auth/redirect-urls).

| Variável | Valor para o site principal |
| --- | --- |
| `LIZZO_APP_URL` | Use o mesmo endereço de **Site URL**, por exemplo `https://gestao.example`. A recuperação por e-mail usa essa origem. |
| `SUPABASE_URL` | URL HTTPS do projeto exibida em **Connect**, como `https://<referencia-do-projeto>.supabase.co`. Não cole a URI com a senha do PostgreSQL. |
| `SUPABASE_PUBLISHABLE_KEY` | Chave publicável do projeto, com prefixo `sb_publishable_`, em **Settings → API Keys**. Consulte os [tipos de chave](https://supabase.com/docs/guides/getting-started/api-keys). |

O segredo do cliente Google fica somente no provedor configurado no Supabase. O código rejeita a chave secreta, `service_role` e o antigo JWT `anon` nesse campo. Use o [modelo local](../.env.example) como referência. Nunca envie senhas, cookies, códigos, links de recuperação ou valores de conexão por mensagens.

## Primeira entrada de quem já tem conta

1. Entre **com a senha do Lizzo**. Para o titular, abra **Administração**.
2. Abra **Meu perfil → Vincular Google**. Confirme a senha atual do Lizzo e escolha a conta Google com o mesmo endereço. O navegador precisa manter a sessão original até o retorno.
3. Confira o aviso de vínculo. Saia e use **Continuar com Google**. O fundador deve chegar a **Empresas e clientes**. Um cliente só vê as empresas autorizadas.
4. Para remover o vínculo, use **Meu perfil → Desvincular Google** e confirme a senha. As outras sessões do Lizzo são encerradas. Essa operação não apaga o usuário no Supabase nem revoga permissões no painel da conta Google.

Uma conta Google nova pode iniciar um cadastro comum em **Entrar** ou **Assinar**. A tela explica como acessar uma empresa. Nenhuma assinatura, empresa ou permissão é criada automaticamente. Um convite continua pendente até o aceite e exige o e-mail correspondente. A rota de administração não cria contas pelo Google.

Quem começou pelo Google não recebe uma senha local. Para definir uma, use o [link de recuperação por e-mail](recuperacao.md). **Valide a entrega desse link antes de abrir cadastros reais**. Redefinir a senha encerra as sessões do Lizzo e preserva o vínculo Google. Cada conta comporta um vínculo.

## Testar sem mexer no site

| O que verificar | Comando no terminal do projeto |
| --- | --- |
| Formato das variáveis em `.env.lizzo.local` ou no ambiente do terminal | `npm run google:check` |
| Ambiente opcional do Worker | `npm run google:check -- --worker` |
| Estrutura, permissões e titular da conexão PostgreSQL configurada | `npm run supabase:check`. Essa consulta de leitura acessa o banco indicado. |
| Fluxo automatizado D1 com serviços simulados em loopback | `npm run build` e depois `npm run test:hml` |
| Fluxo automatizado Next.js com PostgreSQL 16 descartável | `npm run test:netlify` em Linux com `pg_virtualenv` |

O diagnóstico de formato não consulta a Netlify ou o Supabase. Ele só imprime nomes de variáveis ausentes ou o retorno esperado. O teste de um login real exige os serviços configurados.

Para usar o Google real no D1 local, crie `.env.email.local` na raiz com as três variáveis da tabela. Use `LIZZO_APP_URL=http://127.0.0.1:5194` e um projeto Supabase de desenvolvimento. Rode `npm run homologar` e abra [Entrar localmente](http://127.0.0.1:5194/entrar). O D1 é independente do banco online. Nesse modo o provedor externo ainda receberá a autenticação. Quando falta configuração, o Worker local exibe o botão desativado com orientações. Na hospedagem pública, o botão continua oculto até a configuração ficar disponível. O primeiro administrador local sempre é criado com senha.

## Conferências e diagnóstico

- **O botão não aparece ou está desativado.** Em homologação local, abra o aviso abaixo do botão e siga o diagnóstico. Use `http://127.0.0.1:5194/entrar` no mesmo computador. O arquivo lido por `npm run homologar` é `.env.email.local` da pasta que iniciou o servidor. Depois de salvar as variáveis, encerre o processo com Ctrl+C e inicie-o novamente.
- **Na hospedagem pública.** Confira as três variáveis, a migração 05 no banco em uso e o novo deploy. A tela de criação do titular local aceita somente senha.
- **A página pede vínculo.** Entre com a senha existente e vincule pelo próprio perfil. Confirme se o e-mail coincide exatamente, inclusive pontos e sufixos.
- **Retorno para a página inicial ou erro de redirecionamento.** Confira as duas URLs da tabela e o domínio aberto. O código do provedor é de uso único. Recomece na mesma aba e evite dois logins simultâneos no mesmo navegador.
- **Para desativar novos acessos pelo Google**, retire a configuração específica do provedor no ambiente e publique de novo. Preserve a origem usada na recuperação de senha. Garanta antes uma alternativa de entrada para quem só usa Google. Sessões emitidas seguem a validade e a revogação próprias do Lizzo.

## O que o servidor confere

A integração usa o [fluxo PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) com S256. Um cookie HttpOnly guarda o verificador temporário. O estado local expira em dez minutos ou no primeiro retorno. O código do provedor pode expirar antes. A tabela `oauth_requests` guarda o resumo da tentativa, seu destino permitido, o contexto de autenticação, o resumo da sessão em caso de vínculo e a validade. Uma nova tentativa limpa linhas vencidas.

O servidor consulta o usuário no Supabase e o [UserInfo do Google](https://developers.google.com/identity/openid-connect/openid-connect). Exige provedor Google, identificador `sub` correspondente, e-mail confirmado e `email_verified` verdadeiro. Grava um resumo único do projeto, da identidade Supabase e do identificador Google em `accounts.google_identity`. Os tokens externos ficam em memória durante a troca. O servidor solicita o encerramento apenas da sessão intermediária e emite o cookie próprio do Lizzo.

Isso confirma a identidade Google apresentada. Endereços externos ao Gmail e ao Workspace podem exigir comprovação adicional da posse atual da caixa. O cadastro direto com senha ainda não verifica a caixa no primeiro acesso. Não há acesso a Gmail, Drive ou Planilhas. Revise o [inventário de privacidade](privacidade.md) antes do piloto.
