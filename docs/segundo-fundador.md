# Lizzo · Contas e fundadores

Qualquer fundador ativo pode cadastrar **uma conta comum** ou **outro fundador**. Cada pessoa tem seu próprio login, suas sessões e sua recuperação de senha. A primeira vaga continua com o titular original. O cadastro usa o esquema privado `lizzo_app`. Criar um usuário em Authentication no Supabase ou mudar o cargo no perfil não concede a função de fundador.

| Tipo | O que a pessoa recebe depois da troca de senha |
| --- | --- |
| Conta comum | Acesso ao próprio perfil, ao plano e às empresas que a autorizarem. O cadastro não cria assinatura, loja ou perfil de funcionário. |
| Fundador | Administração da plataforma, cadastro de contas e fundadores, diretório comercial, atendimento e homologação. A amostra interna é compartilhada. Os modelos particulares de cada fundador permanecem separados. |

## 1. Preparar a instalação

- **Local** — execute `npm run homologar` na pasta da `main`. O servidor atualiza o D1 local. Use identidades fictícias.
- **Netlify com Supabase** — faça backup e confira o projeto. Siga o [guia do servidor](../supabase/servidor/README.md). Se faltar a [etapa 08](../supabase/servidor/08_segundo_fundador.sql), aplique-a primeiro. No **SQL Editor → New query**, execute o conteúdo inteiro de [09_contas_painel.sql](../supabase/servidor/09_contas_painel.sql) antes de publicar o código. O resultado mostra a quantidade de fundadores cadastrados. A etapa preserva as contas existentes e não exige preencher a vaga 2.
- **Conferência** — com a conexão do ambiente certo configurada, rode `npm run supabase:check`. Procure a mensagem **Cadastro de contas pelo painel disponível**. Um push não aplica o SQL.

A etapa 09 registra o criador em `accounts.provisioned_by` e permite novas vagas em `stage_admin`. O servidor continua sem permissão direta de escrita em `stage_admin`. Uma função privada confere a sessão e o vínculo do fundador e grava a conta e a vaga na mesma transação. A instalação local faz a gravação em lote.

## 2. Cadastrar pelo painel

1. Entre com sua conta de fundador em **Administração → Contas → Nova conta**. Escolha o tipo de conta. A opção inicial é **Conta comum**.
2. Confira o nome e o e-mail com a pessoa. O endereço deve ser novo e estar sob o controle dela, pois poderá receber links de recuperação. O painel não promove contas existentes.
3. Informe e repita uma senha inicial diferente da sua. O Lizzo aceita de 6 a 128 caracteres, incluindo letras, números, espaços e símbolos, sem exigir mistura. Uma senha feita só de espaços é recusada. Prefira uma senha longa, exclusiva e aleatória, especialmente para fundadores.
4. Confirme **sua própria senha do Lizzo**, inclusive se entrou pelo Google. Para um fundador, marque também a confirmação de que essa pessoa poderá administrar a plataforma e criar outros fundadores.
5. Clique em **Criar conta** ou **Criar fundador**. Entregue a senha inicial à pessoa por um canal privado. O cadastro não envia e-mail automático nem permite consultar a senha depois.

A aba lista os fundadores e as contas criadas pelo painel. A busca é por nome. O e-mail aparece parcialmente oculto, junto do estado de ativação, data e responsável pelo cadastro. As demais contas de autoatendimento ficam fora dessa lista.

## 3. Fazer o primeiro acesso

A pessoa entra com o e-mail e a senha inicial, escolhe e repete **uma nova senha diferente** e seleciona **Salvar senha e entrar**. A senha inicial, sozinha, não cria sessão. A conta passa de **Aguardando troca** para **Ativa** e a senha inicial deixa de funcionar. Só então o fundador aparece como opção de suporte para as lojas. Se a senha inicial for perdida, use a [recuperação por e-mail](recuperacao.md). O fundador que cadastrou a conta não pode redefinir a senha dela pelo painel.

## 4. Alternativa pelo terminal para a segunda vaga

O comando abaixo é opcional e exclusivo da vaga 2, se ainda estiver livre. Para exigir a troca no primeiro acesso ou criar mais fundadores, use o painel. A senha escolhida no terminal já é definitiva.

Use o terminal na raiz do projeto. Escolha **uma** das opções abaixo. Confira o endereço com a pessoa antes de autorizar. Use um e-mail exclusivo que ela controle e que ainda não pertença a uma conta do Lizzo.

**Com senha escolhida no terminal**

```bash
npm run supabase:fundador
```

Informe nome, e-mail e uma senha exclusiva de 6 a 128 caracteres. Você pode combinar letras, números, espaços e símbolos. A senha não pode ser composta apenas de espaços. Digite a senha duas vezes. A entrada fica oculta. Evite passar senhas pela linha de comando, pelo chat ou pelo Git. Só use este modo se a própria pessoa puder digitar a senha.

**Para o outro fundador escolher a própria senha por e-mail**

Verifique antes se a [recuperação por e-mail](recuperacao.md) está funcionando no site.

```bash
npm run supabase:fundador -- --por-email
```

Informe apenas o nome e o e-mail. O comando usa uma senha aleatória que não é exibida. A mensagem de recuperação será solicitada no próprio site, depois do cadastro.

**Para concluir, em qualquer das opções**

1. O comando funciona offline e apenas gera SQL. Em uma nova consulta no SQL Editor, execute o bloco completo de `begin;` a `commit;`. Ele contém dados privados e o hash da senha. Não publique, não envie pelo chat e não o salve no repositório.
2. Confira o resultado com a consulta abaixo. Ela deve mostrar dois nomes em vagas diferentes.
3. Acesse a página **Administração** do Lizzo em outra janela. Na opção por e-mail, o novo fundador usa **Esqueci minha senha**, abre o link recebido, define a senha e entra com o próprio e-mail. O cadastro não envia convite automaticamente.
4. Opcionalmente, execute `npm run supabase:check` com a conexão de homologação configurada. O diagnóstico informa se a segunda vaga está ocupada.

```sql
select f.slot as vaga, a.name as fundador
from lizzo_app.stage_admin f
join lizzo_app.accounts a on a.id = f."user"
order by f.slot;
```

## 5. Validar a separação de acesso

Entre como dono de uma loja de teste. Abra **Acessos → Autorizar suporte**, escolha o nome e a vaga do fundador e confirme o prazo de 24 horas. Apenas um fundador recebe essa autorização por vez. O dono pode encerrá-la a qualquer momento e escolher outro fundador ativo. Os registros de atividade identificam o autor. A autorização anterior não passa para o novo fundador.

Para conferir, entre nas duas contas em navegadores separados. Ambos veem o diretório comercial e o atendimento. Só a conta selecionada deve conseguir abrir a loja com o suporte autorizado. Encerre o suporte e recarregue a loja para confirmar o bloqueio.

## 6. Quando o cadastro for recusado

- **Missing script: "supabase:fundador"** — O npm procura o comando no projeto da pasta atual. Abra a pasta da `main` atualizada, confira `git branch --show-current` e `npm pkg get scripts.supabase:fundador`. O segundo comando deve mostrar `node scripts/create-admin.mjs --segundo`. Se o terminal estiver em `Nexo` e a cópia da `main` estiver ao lado em `Lizzo-main`, execute `npm --prefix ../Lizzo-main run supabase:fundador`. Outra opção é abrir o [workspace da versão atual](../Lizzo.code-workspace) e usar **Terminal → Executar Tarefa → Lizzo • Gerar SQL do segundo fundador**.
- **E-mail já cadastrado** — O comando não promove clientes, funcionários ou outras contas existentes. Use um e-mail administrativo novo. Se a conta já for fundadora e perdeu a senha, use a recuperação.
- **Vaga ocupada** — Confira os nomes pela consulta acima. O comando não substitui contas. Use **Contas → Nova conta** para novos fundadores.
- **Falta o titular original** — Confira o projeto. Somente em uma instalação nova use `npm run supabase:admin` para a primeira vaga.
- **Falha durante a execução do SQL** — Confira a mensagem e a consulta de verificação antes de repetir. A criação da conta e do vínculo ocorre na mesma transação.
- **Aparece apenas uma conta em homologação local** — O servidor iniciado por `npm run homologar` usa D1 separado do PostgreSQL da Netlify. Não copie senhas ou dados reais para esse ambiente.
