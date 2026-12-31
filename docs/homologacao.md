# Lizzo · Revisão local e implantação controlada

**Esta versão está preparada para revisão local.** Nenhum passo da seção de hospedagem é necessário para testar no computador. Leia também os [fluxos e permissões](fluxos.md) e o [guia de privacidade](privacidade.md).

## 1. Abrir no VS Code e conferir

Abra o arquivo `Lizzo.code-workspace` da cópia de trabalho ou abra a pasta que contém `package.json`, `app` e `scripts`. Use Node.js 24. No terminal integrado, pare com Ctrl+C uma instância anterior de homologação antes de executar o comando.

```bash
npm run homologar
```

O comando recompila o código e inicia em [127.0.0.1 na porta 5194](http://127.0.0.1:5194/). A base local é D1 e as imagens ficam no R2 local, sob `.wrangler/nexo-local`. Não é preciso informar credenciais do Supabase. Se a porta já estiver ocupada, encerre o servidor anterior no terminal que o iniciou. Não apague o diretório do banco.

- **Base nova.** O programa cria uma pasta temporária, aplica as migrações em ordem e só então ativa a base. Abra [Administração](http://127.0.0.1:5194/administracao) para cadastrar o primeiro titular fictício. A conta da Netlify é independente.
- **Base existente da versão anterior.** Com o servidor parado, guarde uma cópia protegida do diretório. O inicializador verifica as colunas de contas e, antes da primeira atualização, cria também uma cópia local cujo nome começa por `.wrangler/nexo-local-antes-perfis-`. Ele aplica as migrações 0004, 0005 e 0006 que estiverem faltando, preserva contas e não repete as migrações iniciais. A cópia inclui dados privados e fica fora do Git. Se o esquema estiver incompleto, pare e investigue antes de prosseguir.
- **Dois diretórios do projeto.** Cada cópia tem sua própria base local. Use sempre a mesma pasta para reencontrar seus cadastros. O arquivo de ambiente da conexão PostgreSQL não é usado pelo modo D1.
- **Revisão.** No controle de versão do VS Code, confira os arquivos modificados e os novos em conjunto. Uma publicação parcial, sem as telas, migrações ou API de perfil, pode quebrar o login. O repositório remoto só recebe mudanças após um envio explícito. Se a branch principal estiver conectada à Netlify, seu envio pode disparar publicação automática.

## 2. Teste manual com identidades independentes

Use perfis de navegador separados para o administrador, o gestor e o colaborador. Duas abas do mesmo perfil compartilham cookies. Para testar sem alterar sua base habitual, use uma cópia limpa do projeto com dados fictícios.

| Etapa | O que fazer | Critério de aceite |
| --- | --- | --- |
| A | Entre como administrador e recarregue. | Empresas e clientes abre sem selecionar loja. A consulta traz metadados, sem dados operacionais. |
| B | Consulte o Mercado Aurora, abra o ambiente interno e volte. | Sem proprietário pessoal ou cobrança. Fica fora da contagem de clientes e não permite convidar pessoas. |
| C | Crie um modelo de loja. Configure módulos, duplique e confira os cadastros. | Configuração copiada, sem registros nem convidados. |
| D | Em outra sessão, simule uma assinatura em [Assinar](http://127.0.0.1:5194/assinar). Crie um produto fictício. No painel do fundador, atualize e busque o nome do gestor. | O diretório mostra empresa, proprietário cadastrado e plano. Os detalhes indicam acesso restrito e não revelam o produto. |
| D1 | Como gestor, siga o [roteiro de entrada de mercadorias](entrada-estoque.md#5-implementação-e-homologação). | O saldo muda uma vez por entrada confirmada. Uma falha em qualquer item preserva todo o lote anterior. |
| D2 | Como dono de um supermercado de teste vazio, abra **Configurações → Importar e exportar** e selecione o [exemplo](../examples/migracao/cadastros.json). Confira a prévia, feche sem confirmar e consulte o estoque. Depois, repita o fluxo e confirme. | A prévia não grava dados. Após confirmar, aparecem um produto a R$ 9,99, saldo de 2,125 kg, um fornecedor vinculado, um cliente e uma entrada de estoque. Não há venda nem receita. |
| D3 | Repita o envio do mesmo exemplo e teste uma cópia com outro preço para o mesmo SKU. Verifique outra empresa, uma conta de funcionário e um fundador com suporte autorizado. | A repetição ignora os três cadastros. O preço diferente gera conflito e o saldo permanece em 2,125 kg. A outra loja continua inalterada. Apenas o dono pode usar o menu de transferência. |
| D4 | Em uma empresa de teste com Relatórios e exportações ativos, baixe as três categorias. Siga o [guia Firebird](migracao-firebird.md) para converter o pacote em `.fdb` e gerar outro pacote a partir dele. | O arquivo mantém os zeros do SKU e do GTIN, preço, quantidade e vínculo com o fornecedor. A prévia na mesma empresa reconhece os três cadastros. |
| E | O gestor convida o administrador apenas para Clientes. O administrador aceita pelo link e entra. | Acesso limitado a Clientes, sem Estoque, gestão de equipe ou configuração. Após revogar, o servidor nega novas consultas. |
| E1 | Como dono, abra Personalização, crie um módulo com campo próprio e desligue Logística. Saia e entre novamente. | A escolha persiste. Os outros colaboradores não recebem os novos módulos automaticamente. |
| E2 | Como dono, escolha Acessos → Autorizar suporte. Em outra sessão, atualize o painel do fundador e abra a loja autorizada. | O fundador pode personalizar a empresa e operar os módulos. O menu Acessos fica reservado ao dono. Outra loja permanece fechada. |
| E3 | Altere a marca como fundador. Sem atualizar a tela do dono, encerre o suporte e tente uma nova alteração como fundador. | A API bloqueia o fundador. O dono vê a marca alterada e os eventos de suporte. |
| E4 | No painel da plataforma, abra Homologação, selecione a amostra e registre um resultado. | Apenas modelos internos e o exemplo aparecem. As lojas dos clientes e o menu operacional ficam separados do roteiro. |
| F | Alterar o cargo de um colaborador para “Fundador” pelo perfil. | O cargo aparece, mas nenhuma permissão administrativa é criada. |
| G | O gestor altera o próprio nome. Atualize o diretório pela conta de fundador. | O nome muda no diretório. O painel não permite editar o perfil ou a senha de uma conta existente. |
| G1 | No painel, abra **Contas → Nova conta**. Teste uma senha de fundador incorreta e depois crie uma conta comum e outra de fundador com e-mails fictícios distintos. | A senha incorreta bloqueia o envio. Com a confirmação correta, as contas aparecem como **Aguardando troca**. Repetir um e-mail deve preservar a conta original. |
| G2 | Em sessões separadas, entre com a senha inicial de cada conta. Escolha outra senha e tente reutilizar a inicial. | Antes da troca, a sessão fica bloqueada. Depois, só a nova senha funciona. A conta comum não vê a administração. O novo fundador pode criar contas, mas só opera uma loja após autorização do dono. |
| H | Use uma conta de teste em dois navegadores e siga o [roteiro de recuperação](recuperacao.md). | Sem configuração, a indisponibilidade é explícita. Com envio ativo, só o último link válido funciona e o uso encerra as duas sessões. |
| I | Com a preferência antiga de alto contraste salva, confira a migração para Escuro. Alterne entre Claro e Escuro. Navegue com teclado e recarregue. | A preferência persiste. Confira menus, tabelas, gráficos, formulários, mensagens, foco e janelas de diálogo. |
| J | Teste a página comercial, anote um pedido fictício e altere seu status no painel. | A lista só aparece ao abrir Comercial. Um usuário comum não pode consultá-la. |
| K | Siga o [teste do Google](google.md) com a conta existente e outra nova. | A primeira exige senha para o vínculo. A segunda começa sem empresa. Ao desvincular, as outras sessões são encerradas. |
| L | Deixe uma loja sem interação por 90 segundos e observe a rede. Retome o uso. | Param os pedidos periódicos de acesso, que recomeçam na primeira interação. A API continua exigindo acesso em toda operação. |

## 3. Verificações automatizadas

Use `npm run test:sql-guide` para validar o [manual SQL](consultas-supabase.md). Essa suíte e `npm run test:netlify` verificam a origem local, o marcador do `pg_virtualenv` e o diretório retornado pelo servidor antes da primeira escrita. A porta escolhida pelo PostgreSQL pode ser 5432 quando estiver livre. Um servidor comum nessa porta não passa pela verificação do diretório temporário.

Execute na raiz do projeto, com as dependências instaladas. Rode os builds em sequência, pois Vinext e Next geram tipos na mesma área de trabalho.

```bash
npm run lint
npm run test:unit
npm run test:db-config
npm run build
npm run test:hml
npm run typecheck
npm run test:netlify
```

- Para uma versão que inclua o conversor, execute também `npm run test:fdb` e `npm run test:fdb:cloud` com o Docker ativo. A suíte cria bancos temporários com dados fictícios e verifica o modelo vazio, a conversão nos dois sentidos e o filtro por empresa em uma tabela compartilhada.
- `test:db-config` valida formatos de conexão, TLS e configuração do Google sem sair do computador. As duas suítes de integração simulam os serviços de identidade e e-mail em loopback.
- `test:hml` monta uma base temporária da revisão anterior, faz backup e atualização, testa o reinício e executa os cenários com um Worker local. Ao final, restaura uma cópia fria para conferir operações, imagem, sessão e revogação.
- `typecheck` regenera os tipos de rota do Next antes da verificação TypeScript. Isso evita misturar tipos gerados pelos dois compiladores.
- `test:netlify` exige Linux com PostgreSQL 16 e `pg_virtualenv`. Ele gera um build Next.js e usa um banco temporário local com o papel restrito do servidor. Testa atualização repetida, preservação do titular e arquivamento de uma amostra anterior. Não usa o Supabase remoto.
- A suíte comum cobre a consulta de responsáveis, edição própria, bloqueio de troca direta, recuperação por caixa simulada, link antigo, uso simultâneo, revogação de sessões, permissões e operações. O PostgreSQL também testa o vencimento. O receptor de teste não envia mensagens a terceiros.
- A cobertura automatizada não substitui auditoria independente, testes de carga, restauração remota, inspeção de todas as combinações de cores personalizadas ou validação formal de acessibilidade.

### Publicação e conferência da transferência de cadastros

A suíte `test:netlify` roda no computador. Ela não publica o site. O [fluxo de publicação contínua da Netlify](https://docs.netlify.com/build/configure-builds/overview/) depende do envio do código à branch de produção e de um deploy publicado com sucesso.

1. Antes do envio, confira com `git status --short` os arquivos modificados e os novos. Inclua a tela, as regras, a API, o conversor, os testes, a documentação e o exemplo fictício. Deixe bases de clientes, pacotes pessoais e variáveis de ambiente fora do repositório.
2. Após o envio à `main`, compare `git rev-parse --short HEAD` com o commit do deploy de produção marcado como **Published** no painel da Netlify. Uma página de login acessível, por si só, não confirma a versão publicada.
3. Abra o site atualizado como dono de uma empresa de teste. Repita D2 a D4 com dados fictícios. Se só quiser verificar a disponibilidade, abra a prévia e saia sem confirmar. O acesso de fundador no Mercado Aurora não serve para essa verificação.
4. Com o serviço desativado, confira o aviso **Em breve**, a recusa da API e o funcionamento do JSON. Para testar `.fdb` dentro do próprio painel, siga o [roteiro do conversor hospedado](firebird-hospedado.md). O serviço Docker tem implantação própria.
5. O recurso reutiliza os cadastros, movimentos e logs existentes. Uma instalação já atualizada não exige nova migração SQL para esta entrega. Voltar o deploy não desfaz lotes gravados. Antes de usar uma base de cliente, valide a cópia autorizada em ambiente separado e confira a restauração, os vínculos e os saldos com o responsável.

## 4. Dados antigos e plano de atualização do PostgreSQL

**Apenas depois de decidir implantar.** Use o [guia do servidor](../supabase/servidor/README.md). A aplicação utiliza o esquema privado `lizzo_app` com 13 tabelas após a etapa 05 e 14 após a etapa 07. O modelo alternativo em `supabase/migrations` não participa deste login.

1. Separe homologação e produção. Registre a versão atual, faça backup protegido do PostgreSQL e ensaie a restauração. Confira se existem empresas, acessos, assinaturas ou amostras antigas. Não use nomes de lojas para inferir titularidade.
2. Com a instalação inicial, senha do servidor e titular existentes, aplique apenas as migrações pendentes em consultas separadas, na ordem [03_perfis.sql](../supabase/servidor/03_perfis.sql), [04_recuperacao.sql](../supabase/servidor/04_recuperacao.sql) e [05_google.sql](../supabase/servidor/05_google.sql). Em uma base anterior, siga com [06 para mídias](../supabase/servidor/06_midias_atendimento.sql) e [07 para WhatsApp](../supabase/servidor/07_whatsapp.sql) se ainda faltarem. Não repita o cadastro de administrador nem a geração da senha de banco. Em seguida confira [08, segunda vaga de fundador](../supabase/servidor/08_segundo_fundador.sql) e aplique [09, contas pelo painel](../supabase/servidor/09_contas_painel.sql). Em instalação nova, siga o guia do servidor até a etapa 09.
3. A etapa 03 cria os campos de perfil e a 04 adiciona o resumo único do link e o vencimento em `accounts`. A 04 também cancela propostas antigas sem aplicá-las e revoga a permissão de escrever nas colunas de pedidos. Se precisar reaplicar a 03, volte a executar 04 e 05 em ordem. A etapa 05 inclui o vínculo Google da conta e a tabela `oauth_requests` com RLS. Nenhuma das três altera senhas. Confira a [configuração do e-mail](recuperacao.md) antes da liberação.
4. A amostra automática antiga só é arquivada se proprietário e marcador de demonstração apontam para o titular e não há assinatura nem registro de acesso, inclusive convite pendente. O marcador pessoal é removido e o proprietário técnico passa a `archived-demo`. Os identificadores, operações, imagens, revisões e registros permanecem. A nova demonstração usa outro identificador reservado e proprietário técnico `demo`. Não há transferência automática de dados.
5. A lista marca vínculos antigos sem assinante reconhecido para revisão. Confirme a origem, o responsável e o escopo dos acessos antes de classificar um ambiente antigo. Não há transferência de titularidade automática. Acessos explícitos de equipe são preservados.
6. Faça a atualização em janela controlada, sem acessos à versão anterior entre a migração e a troca do código. A versão anterior ainda pode criar uma nova amostra vinculada ao titular. A nova versão espera as colunas de perfil e recuperação. Se faltarem colunas ou privilégios, a consulta de disponibilidade pode informar LZ05.
7. Se autorizado a conferir o banco de homologação configurado no ambiente, rode `npm run supabase:check`. Esta consulta usa a conexão configurada e valida as tabelas, privilégios e titular. Não é parte dos testes locais sem nuvem. Nunca cole valores de conexão em mensagens ou commits.
8. Só após aprovar o conjunto, publique a revisão numa homologação separada. Repita a matriz acima por HTTPS. Verifique cookies seguros e isolamento com identidades independentes. Evite que previews recebam os segredos do ambiente principal.

### Consulta opcional de inventário

A consulta informa contagens sem expor nomes, e-mails, saldos ou endereços de conexão. Ela não concede acesso.

```sql
select
  count(*) filter (where c.owner = a."user") as ambientes_antigos,
  count(*) filter (where c.demo_for = a."user") as amostras_vinculadas,
  count(*) filter (where c.owner = 'archived-demo') as amostras_arquivadas,
  count(*) filter (where c.owner = 'demo') as demonstracoes_internas
from lizzo_app.companies c
cross join lizzo_app.stage_admin a
where a.slot = 1;
```

### Reversão

Após criar contas pelo painel, evite voltar a versões que desconhecem as senhas iniciais ou reconhecem apenas duas vagas. Suspenda novos cadastros e valide uma versão compatível em cópia isolada. Não remova fundadores nem restaure o limite de duas vagas sobre uma base com vagas adicionais.

Se uma conta visualizar outra empresa indevidamente, interrompa o acesso ao ambiente e preserve evidências. O build anterior tinha uma regra mais ampla para o fundador. Não o reative publicamente como solução de emergência. Reproduza a falha em cópia isolada e verifique as permissões antes de reabrir. Um rollback da Netlify não restaura o banco. Não exclua as colunas de perfil nem descarte dados novos sem um plano de reconciliação. Para restauração local, pare o serviço, preserve a pasta atual sob outro nome e restaure a cópia correspondente à versão em teste.

## 5. Mapa dos arquivos

| Área | Onde revisar |
| --- | --- |
| Destino após login, seleção de empresa e retorno | [Workspace](../apps/web/src/features/workspace/workspace.tsx) e [painel](../apps/web/src/features/platform/platform.tsx) |
| Limites por empresa, demonstração e convites | [API principal](../apps/api/src/modules/workspace/workspace.controller.ts) e [API comercial](../apps/api/src/modules/commercial/commercial.controller.ts) |
| Identidade, senha e sessões | [Autenticação](../apps/api/src/modules/auth/login.service.ts) |
| Login Google | [Interface](../apps/web/src/features/auth/google-access.tsx), [fluxo no servidor](../apps/api/src/modules/auth/google-login.service.ts), [provedor](../apps/api/src/infrastructure/google/google.provider.ts), [teste local](../tests/google.mjs) e [configuração](google.md) |
| Conexões e inatividade | [PostgreSQL](../apps/api/src/infrastructure/database/pool.mjs) e [banco sob demanda](banco-sob-demanda.md) |
| Perfil e recuperação | [Perfil](../apps/web/src/features/auth/profile.tsx), [API do perfil](../apps/api/src/modules/auth/profile.controller.ts), [formulário de recuperação](../apps/web/src/features/auth/password-recovery.tsx) e [envio](../apps/api/src/infrastructure/email/recovery-mail.ts) |
| Aparência | [Seletor](../apps/web/src/shared/theme/theme.tsx) e [cores, foco e layout](../apps/web/src/styles/appearance.css) |
| Banco local e PostgreSQL | [D1 0004](../drizzle/0004_perfis.sql), [D1 0005](../drizzle/0005_recuperacao.sql), [D1 0006](../drizzle/0006_google.sql), [servidor 03](../supabase/servidor/03_perfis.sql), [servidor 04](../supabase/servidor/04_recuperacao.sql) e [servidor 05](../supabase/servidor/05_google.sql) |
| Migração Firebird | [Guia](migracao-firebird.md), [tela](../apps/web/src/features/transfer/transfer.tsx), [regras](../packages/domain/src/transfer/plan.ts), [conversor local](../tools/firebird/server.mjs) e [testes](../tests/firebird.mjs) |
| Testes | [Cenários comuns](../tests/operations.mjs), [restauração D1](../scripts/check-hml.mjs) e [PostgreSQL](../tests/postgres/netlify.mjs) |
