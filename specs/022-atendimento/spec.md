# Especificação 022 · Atendimento, anexos e avaliação

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O titular conversa com o suporte pelo canal da própria empresa. A equipe da plataforma encerra o atendimento e o titular avalia.

O limite de leitura não apaga as mensagens mais antigas. Avisos sonoros e pop-ups dependem do navegador. A retenção definitiva permanece uma decisão à parte.

## Regras

A conversa é armazenada em registros de chat por empresa. A consulta devolve até as 100 mensagens mais recentes em ordem cronológica. A última mensagem delimita o encerramento.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma mensagem com mídia privada | Um usuário tenta abrir a mídia pela rota de imagens de produto | A API recusa o acesso. |
| Uma mensagem nova durante o encerramento | O fundador tenta finalizar usando a mensagem anterior | O fechamento desatualizado é recusado. |
| Um atendimento encerrado | O titular envia nota de 1 a 5 duas vezes | Somente a primeira avaliação é aceita. |
| Um atendimento avaliado | Chega outra mensagem | Um novo atendimento é iniciado sem substituir a avaliação anterior. |

## Implementação e evidência

- **Interface** · [support/support-chat.tsx](../../apps/web/src/features/support/support-chat.tsx) · [support/support-desk.tsx](../../apps/web/src/features/support/support-desk.tsx)
- **Servidor** · [support/chat.controller.ts](../../apps/api/src/modules/support/chat.controller.ts) · [workspace/images.service.ts](../../apps/api/src/modules/workspace/images.service.ts)
- **Regras e contratos** · [support/chat.ts](../../packages/contracts/src/support/chat.ts)
- **Testes relacionados** · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Atendimento, anexos e avaliação](../../docs/central-atendimento.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
