# Como desenvolvemos o Lizzo com apoio de IA

Os colaboradores são responsáveis pelo produto e pela engenharia do Lizzo. Cabe à equipe entender o trabalho das lojas, definir as regras, desenhar os fluxos, escrever e integrar o código, avaliar os resultados e decidir quando uma versão pode ser publicada. Usamos IA para explorar alternativas, preparar material técnico e apoiar a implementação sob orientação da equipe.

[Guia de contribuição](../CONTRIBUTING.md) · [Princípios do projeto](../.specify/memory/constitution.md) · [Especificações](../specs/README.md) · [Arquitetura](../ARCHITECTURE.md)

## Quem faz o quê

| Etapa | Como a IA pode ajudar | Decisão e trabalho dos colaboradores |
| --- | --- | --- |
| Produto e experiência | Organizar relatos, apontar ambiguidades e sugerir cenários de erro. | Conversar com os usuários, definir o problema, as regras, o fluxo de telas e o critério de aceite. |
| Especificação | Redigir rascunhos de `spec.md`, `plan.md` e `tasks.md`, cruzar requisitos com testes e identificar lacunas. | Escolher o escopo, conferir as exceções e validar se cada cenário representa o uso real. |
| Arquitetura | Mapear dependências, comparar alternativas e preparar diagramas e registros de decisão. | Avaliar custos, isolamento das empresas e impacto na manutenção. Escolher os limites entre interface, API, domínio e banco. |
| Implementação | Sugerir ou gerar trechos de código, refatorações, scripts, consultas, migrações e testes. | Desenvolver e integrar as funcionalidades, ler o diff completo, corrigir as propostas e responder pelo código aceito. |
| Validação | Executar verificações locais, reproduzir falhas com dados fictícios e resumir os resultados. | Conferir as evidências e testar os fluxos com os perfis envolvidos. Investigar falhas e aceitar ou rejeitar a mudança. |
| Operação | Preparar guias de implantação, diagnóstico e reversão. | Autorizar a publicação, gerenciar credenciais, aplicar mudanças no ambiente autorizado e monitorar o resultado. |

## Da regra de negócio à revisão

1. **Descreva o comportamento.** Dê um exemplo verificável e registre o que deve acontecer em caso de recusa. Identifique as decisões que ainda dependem da equipe.
2. **Forneça o contexto mínimo.** Use o contrato, a regra e os testes pertinentes. Substitua empresas, nomes, e-mails, documentos e valores reais por dados fictícios. Mantenha chaves, cookies, URLs de conexão, conversas de suporte, cópias de bancos e resultados privados fora de prompts e de PRs.
3. **Examine a proposta.** Confira os arquivos alterados, dependências, permissões, efeitos em outros módulos e possibilidades de reversão. Para scripts SQL, leia cada comando, verifique o escopo por empresa e ensaie em uma cópia descartável.
4. **Registre o que foi verificado.** Relacione o comportamento a um teste e identifique o ambiente. Diferencie execução local, homologação e produção. Uma revisão gerada pela ferramenta não substitui o aceite do colaborador responsável.
5. **Atualize a referência correta.** Regras ficam na especificação, escolhas técnicas no registro de decisão, instruções de uso no manual e evidências da entrega no PR. Quando a IA tiver participação relevante, descreva em poucas linhas a contribuição e o que foi conferido pela equipe.

## Exemplo de registro para uma entrega

> **Transferência de cadastros.** A equipe definiu que o titular deve conferir os dados antes de gravar. A IA ajudou a analisar os limites da hospedagem, organizar a especificação, elaborar o código de integração, preparar scripts de teste e escrever o guia de implantação. A revisão deve conferir a permissão da empresa, o destino do arquivo, a repetição de um lote e o comportamento com o serviço desligado. A validação local não confirma a ativação do serviço em produção.

Consulte o [exemplo de especificação](../specs/026-firebird-web/spec.md), a [decisão de arquitetura](decisoes/0003-firebird-hospedado.md) e o [modelo de PR](../.github/pull_request_template.md). Use o tipo do commit para indicar o efeito da entrega, como `feat`, `fix`, `refactor`, `test` ou `docs`. Registre a assistência de IA onde ela ajudar a revisão, sem transcrever conversas privadas.

## IA durante o desenvolvimento e IA dentro do produto

O uso de uma ferramenta pela equipe não conecta o assistente das lojas a um provedor. Nesta versão, a [sessão](../apps/api/src/modules/workspace/session.query.ts) devolve `hasAI: false` e a [API](../apps/api/src/modules/workspace/workspace.controller.ts) recusa a operação `ask`. Ligar o módulo na configuração da empresa, por si só, não habilita respostas de um modelo.

Uma futura integração precisa de critérios próprios para finalidade, dados permitidos, autorização por empresa, custos, retenção, falha do provedor e desligamento. Até a implementação e a validação desses critérios, trate a integração como pendente.
