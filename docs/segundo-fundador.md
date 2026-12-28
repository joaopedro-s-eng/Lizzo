# Lizzo · Cadastro do segundo fundador

O Lizzo aceita duas contas de fundador. Cada pessoa tem login, senha, sessões e recuperação próprios. A vaga 1 continua com o titular original. A vaga 2 dá acesso à administração da plataforma, ao diretório comercial, à homologação e aos atendimentos da plataforma. Os modelos particulares de cada fundador permanecem separados. A amostra interna é compartilhada.

O acesso às vendas, ao estoque e aos demais registros de uma loja depende de autorização do dono. O convite comum de uma empresa e o cadastro em Authentication do Supabase não concedem a função de fundador. O aplicativo consulta as vagas no esquema privado `lizzo_app`. O servidor web não tem permissão de gravar em `stage_admin`.

## 1. Atualizar a instalação existente

1. Faça backup e confirme que o projeto aberto no Supabase é o mesmo usado pela aplicação. Se estiver em uma instalação anterior, confira as etapas pendentes no [guia do servidor](../supabase/servidor/README.md).
2. Abra [08_segundo_fundador.sql](../supabase/servidor/08_segundo_fundador.sql). Copie o arquivo inteiro no **SQL Editor** e execute uma vez. A consulta final deve mostrar a vaga 1 ocupada. O script aceita repetição, preserva o titular, restringe as vagas a 1 e 2 e exige uma conta diferente por vaga. Não cria nenhuma conta. Se já houver uma vaga 2 ocupada, pare e confira o responsável.
3. Publique a versão da aplicação que reconhece as duas vagas e aguarde o deploy da Netlify. Confira que seu acesso em **Administração** permanece normal. Um push não executa a migração. A versão antiga não reconhece a segunda vaga.

## 2. Criar a segunda conta

Use o terminal na raiz do projeto. Escolha **uma** das opções abaixo. Confira o endereço com a pessoa antes de autorizar. Use um e-mail exclusivo que ela controle e que ainda não pertença a uma conta do Lizzo.

**Com senha escolhida no terminal**

```bash
npm run supabase:fundador
```

Informe nome, e-mail e uma senha exclusiva de 12 a 128 caracteres. Digite a senha duas vezes. A entrada fica oculta. Evite passar senhas pela linha de comando, pelo chat ou pelo Git. Se você precisou definir uma senha inicial, o outro fundador pode usar a recuperação por e-mail para escolher a dele.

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

## 3. Validar a separação de acesso

Entre como dono de uma loja de teste. Abra **Acessos → Autorizar suporte**, escolha o nome e a vaga do fundador e confirme o prazo de 24 horas. Apenas um fundador recebe essa autorização por vez. O dono pode encerrá-la a qualquer momento e escolher o outro. Os registros de atividade identificam o autor. A autorização anterior não passa para o novo fundador.

Para conferir, entre nas duas contas em navegadores separados. Ambos veem o diretório comercial e o atendimento. Só a conta selecionada deve conseguir abrir a loja com o suporte autorizado. Encerre o suporte e recarregue a loja para confirmar o bloqueio.

## 4. Quando o cadastro for recusado

- **E-mail já cadastrado** — O comando não promove clientes, funcionários ou outras contas existentes. Use um e-mail administrativo novo. Se a conta já for fundadora e perdeu a senha, use a recuperação.
- **Vaga ocupada** — Confira os nomes pela consulta acima. Uma nova tentativa não substitui contas nem cria uma terceira vaga.
- **Falta o titular original** — Confira o projeto. Somente em uma instalação nova use `npm run supabase:admin` para a primeira vaga.
- **Falha durante a execução do SQL** — Confira a mensagem e a consulta de verificação antes de repetir. A criação da conta e do vínculo ocorre na mesma transação.
- **Aparece apenas uma conta em homologação local** — O servidor iniciado por `npm run homologar` usa D1 separado do PostgreSQL da Netlify. Não copie senhas ou dados reais para esse ambiente.
