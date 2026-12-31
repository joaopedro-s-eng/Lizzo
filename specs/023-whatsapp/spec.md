# Especificação 023 · Canal de WhatsApp da plataforma

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O suporte acompanha contatos da linha configurada. O webhook recebe eventos da integração sem abrir acesso à operação das empresas.

O atendimento interno funciona sem esse canal. A validação com uma linha real depende da configuração do provedor.

## Regras

A integração confere a assinatura do corpo recebido, o destinatário e a identidade da mensagem. A caixa de entrada da plataforma tem persistência própria.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um evento com assinatura ou número de destino incorreto | A API recebe a notificação | O evento não entra na caixa da linha. |
| O mesmo evento recebido duas vezes | O provedor reenvia a notificação | A mensagem aparece uma única vez. |
| Um contato fora da janela de 24 horas | O suporte tenta responder pelo fluxo atual | A resposta livre fica bloqueada. |
| Uma conta sem privilégio da plataforma | Tenta acessar a caixa da administração | O acesso é negado. |

## Implementação e evidência

- **Interface** · [support/whatsapp-desk.tsx](../../apps/web/src/features/support/whatsapp-desk.tsx) · [support/whatsapp-connect.tsx](../../apps/web/src/features/support/whatsapp-connect.tsx)
- **Servidor** · [support/whatsapp.controller.ts](../../apps/api/src/modules/support/whatsapp.controller.ts)
- **Regras e contratos** · [whatsapp/webhook.ts](../../apps/api/src/infrastructure/whatsapp/webhook.ts)
- **Testes relacionados** · [unit/whatsapp.test.mjs](../../tests/unit/whatsapp.test.mjs) · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Canal de WhatsApp da plataforma](../../docs/central-atendimento.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
