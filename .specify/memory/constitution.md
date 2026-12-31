# Constituição de engenharia do Lizzo

**Versão 1.0.0 · Base local para revisão em 31/12/2026**

## I. Um fluxo por especificação

Antes de alterar um comportamento, identifique o responsável, o problema e a empresa afetada. Atualize o [fluxo existente](../../specs/README.md) ou crie uma pasta numerada para um fluxo novo. Registre sucesso, recusa e falha em critérios verificáveis. O plano descreve a solução. As tarefas registram o trabalho e as evidências. Correções pequenas podem usar a especificação existente e um teste de regressão. Para ajustes internos sem efeito funcional, atualize o guia ou a decisão técnica correspondente.

As [responsabilidades da equipe e o uso de IA](../../docs/uso-de-ia.md) valem em todas as etapas. Registre a contribuição relevante da ferramenta e quais verificações os colaboradores realizaram antes da publicação.

## II. Fronteiras de arquitetura

Siga o [mapa do sistema](../../ARCHITECTURE.md). Rotas delegam. A interface gerencia interação. A API autentica, autoriza e coordena. O domínio calcula. Os contratos definem o formato compartilhado. Banco e provedores pertencem à infraestrutura. Uma mudança entre camadas, de tecnologia, de dados ou de implantação pede uma [decisão arquitetural](../../docs/decisoes/README.md) com custos, alternativas e reversão.

## III. Isolamento e proteção dos dados

Valide sessão, vínculo, perfil e escopo na API. Teste outro titular, um colaborador e o suporte temporário quando houver acesso a dados. Considere também os efeitos indiretos de cada operação. Minimize dados enviados para fora do sistema, explique o destino e o descarte. Segredos ficam no servidor. Testes, logs, issues e commits usam dados fictícios.

## IV. Integridade das operações

Preserve valores em centavos, precisão das unidades, autoria, idempotência, revisão e atomicidade dos lotes. Valide o efeito de reenvios, conflitos e interrupções. Documente compatibilidade, backup, ordem de implantação e retorno seguro se houver mudança de esquema. Uma refatoração preserva as regras e os contratos públicos.

## V. Entregas verificáveis e reversíveis

Recurso incompleto fica desligado por padrão e a API recusa a operação. Quando a interface o anunciar, use “Em breve” com controle desabilitado. Teste os dois estados e o comportamento anterior. Regressão, quebra de autorização, inconsistência de dados ou falha em verificação obrigatória bloqueia a integração. Uma dependência externa pendente pode ser registrada separadamente se o caminho desativado estiver seguro e testado.

## VI. Documentação junto com a alteração

Escreva em português e use exemplos curtos. Mantenha no mesmo conjunto de alterações os testes, a especificação ou guia afetado e os links do índice. Separe comportamento, operação e decisão técnica. Inclua instruções de verificação para a equipe e sinalize o que aguarda teste real. Uma revisão humana responde pela entrega, inclusive quando uma ferramenta de IA participa dela.

## Governança

A revisão segue o [guia de contribuição](../../CONTRIBUTING.md). Mudanças nesta constituição requerem justificativa, revisão dos modelos, validação dos testes e incremento de versão. Use a versão principal para regras incompatíveis, a secundária para princípios novos e a de correção para esclarecimentos. Registre as exceções justificadas na decisão ou no PR. O responsável pela revisão confirma o cumprimento das regras antes de integrar.
