# Contribuir com o Lizzo

[Responsabilidades e uso de IA](docs/uso-de-ia.md) · [Manual de consultas no Supabase](docs/consultas-supabase.md)

Comece pelo [mapa de arquitetura](ARCHITECTURE.md) e pela [constituição de engenharia](.specify/memory/constitution.md). O projeto usa [GitHub Spec Kit 1.5.1](https://github.com/github/spec-kit/releases/tag/v1.5.1) com integração Codex, scripts Bash e numeração sequencial. O trabalho pode ser feito manualmente ou com IA. Quem entrega a mudança verifica e explica o resultado.

## Onde registrar cada coisa

| Informação | Lugar | Exemplo |
| --- | --- | --- |
| Comportamento, permissões, falhas e aceite | `spec.md` no [catálogo de fluxos](specs/README.md) | [Firebird no painel](specs/026-firebird-web/spec.md) |
| Desenho técnico, riscos, testes e reversão | `plan.md` da mesma pasta | [Plano 026](specs/026-firebird-web/plan.md) |
| Trabalho concluído e pendências | `tasks.md` da mesma pasta | [Tarefas 026](specs/026-firebird-web/tasks.md) |
| Escolha que altera a arquitetura | [Decisão numerada](docs/decisoes/README.md) | [Conversor hospedado](docs/decisoes/0003-firebird-hospedado.md) |
| Operação, ativação e suporte | Guia específico em `docs/` | [Ativar o conversor](docs/firebird-hospedado.md) |
| Orientação para quem entra no projeto | [README](README.md) e [arquitetura](ARCHITECTURE.md) | Resumo com links para os detalhes |

Cada informação tem uma referência principal. Evite repetir o mesmo procedimento em arquivos diferentes. Mantenha nomes de pastas curtos e estáveis. As especificações 001 a 025 documentam a base anterior. Preserve seus números, melhore os critérios à medida que os fluxos mudarem e acrescente plano e tarefas quando houver uma entrega de várias etapas.

## Rotina de uma alteração

1. Identifique o fluxo e leia o teste que protege o comportamento atual. Para corrigir um defeito, registre o caso de falha e acrescente o teste na mesma entrega.
2. Para um novo fluxo, abra uma pasta com o próximo número disponível. Escreva atores, objetivo, limites e cenários antes do código. Registre a entrada no [índice](specs/README.md).
3. Desenhe o contrato, a autorização, a regra, o efeito nos dados, a interface e o plano de reversão. Acrescente um ADR quando a decisão mudar a arquitetura ou a operação do serviço.
4. Divida a implementação em tarefas pequenas com caminhos e testes. Mantenha os testes junto da alteração. Verifique a funcionalidade anterior, casos de falha, repetição e escopo de empresa.
5. Atualize os guias afetados. Confira os links, execute as verificações e registre o que ainda depende de serviço externo, hardware ou aprovação. Não marque testes que não executou.

## Com Spec Kit e Codex

Os comandos locais ficam em [habilidades do projeto](.agents/skills). Em uma sessão que reconheça a integração, aplique esta ordem.

| Comando | Resultado esperado |
| --- | --- |
| `$speckit-specify` com uma descrição | Especificação do comportamento e critérios mensuráveis. |
| `$speckit-clarify` | Resolve dúvidas importantes sobre regras e limites, quando necessário. |
| `$speckit-plan` | Plano de implementação, análise de impacto e conferência da constituição. |
| `$speckit-tasks` | Tarefas rastreáveis por história. |
| `$speckit-analyze` | Confere inconsistências entre os três documentos antes da implementação. |
| `$speckit-implement` | Executa o plano revisado e anota o progresso. |
| `$speckit-checklist` | Cria uma lista de revisão dos requisitos quando o risco justificar. |

Use `$speckit-constitution` apenas para revisar as normas do projeto. As habilidades instaladas ficam associadas ao repositório. Se a IDE ainda não as mostrar, reabra o projeto e inicie uma sessão nova. O uso por terminal independe do reconhecimento das habilidades.

## Pelo terminal

Use Bash e execute os comandos na raiz do repositório. Para verificar o exemplo existente sem mudar a branch nem gravar o ponteiro da sessão, rode o comando abaixo.

```bash
SPECIFY_FEATURE_DIRECTORY=specs/026-firebird-web SPECIFY_FEATURE_NO_PERSIST=1 npm run spec:check
```

Para um novo fluxo, primeiro revise o número e o nome com `--dry-run`. O exemplo representa apenas uma simulação.

```bash
npm run spec:new -- --dry-run --short-name conciliacao "Conciliação dos recebimentos da loja"
```

Quando for iniciar a entrega, repita sem `--dry-run`. Preencha o `spec.md` gerado, troque os marcadores de número e título e acrescente a referência no catálogo. Depois rode `npm run spec:plan` e revise o plano. Para obter o [modelo de tarefas](.specify/templates/overrides/tasks-template.md), rode `npm run spec:tasks`. O comando mostra o modelo e a pasta selecionada. Crie o `tasks.md` nessa pasta ou use a habilidade de tarefas. Finalize com `npm run spec:check` e `npm run check`.

O estado local fica em `.specify/feature.json` e é ignorado pelo Git. Para retomar uma pasta existente, informe `SPECIFY_FEATURE_DIRECTORY`. A integração instalada separa o número da especificação do nome da branch. Os [modelos em português](.specify/templates/overrides) têm preferência sobre os originais. Ao atualizar o kit, preserve os modelos e a constituição e teste primeiro em uma cópia. O pacote da CLI é `specify-cli==1.5.1`. Os scripts versionados dispensam a reinstalação da CLI em cada máquina.

## Branch, revisão e publicação

A branch de produção é `main`. Uma branch de trabalho é recomendada para alterações de várias áreas, especialmente com dois colaboradores. Para levar mudanças locais ainda sem commit para uma branch de revisão, use `git switch -c refactor/arquitetura-modular` antes de preparar os commits. As alterações do diretório de trabalho seguem com você. Revise `git status --short`, `git diff --check` e `git diff --cached --stat` antes de confirmar.

Abra um PR em rascunho para organizar a revisão. O [GitHub bloqueia o merge de um rascunho](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests). A Netlify pode criar [Deploy Previews](https://docs.netlify.com/deploy/deploy-types/deploy-previews/) ou [deploys de branch](https://docs.netlify.com/deploy/deploy-types/branch-deploys/). Mantenha credenciais de produção restritas ao contexto apropriado e use dados fictícios nas prévias. O rascunho por si só não controla o deploy. Confirme a branch de produção no painel.

O [modelo de PR](.github/pull_request_template.md) separa bloqueios da integração e bloqueios da ativação. Com a revisão pronta, confirme que o estado desligado funciona e que os testes passaram. Se a equipe publicar diretamente pela `main`, faça a mesma revisão antes do push. O [workflow](.github/workflows/qualidade.yml) roda no GitHub após o envio. Ele não impede sozinho que a Netlify inicie um deploy direto da `main`.

## Commits

Descreva o efeito da mudança. A participação de IA não determina o tipo do commit. Separe os assuntos quando houver conjuntos independentes e testáveis.

- `refactor(arquitetura): separa interface, API, domínio e contratos em workspaces`
- `chore(spec-kit): configura modelos, regras e verificações de entrega`
- `feat(migracao): integra a conversão Firebird ao painel do titular`
- `fix(estoque): preserva o saldo ao repetir um lote`
- `docs(pdv): detalha o fluxo de estorno`

## Verificação mínima

Execute `npm run check`. Para alterações na aplicação, siga a [matriz por ambiente](ARCHITECTURE.md#validar-uma-alteração). Quando houver chave de ativação, teste acesso pela API e pela interface nos dois estados. O servidor decide a autorização. Variáveis privadas nunca devem usar o prefixo `NEXT_PUBLIC_`. Em caso de mudança de configuração, siga o guia do serviço, faça novo deploy e confira a versão efetivamente publicada.
