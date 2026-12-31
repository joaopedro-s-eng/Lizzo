# Especificação 008 · Contratação e assinatura do SaaS

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

Um interessado solicita personalização pela página pública. Uma conta autenticada pode experimentar o Essencial e consultar a mensalidade da plataforma.

A simulação não movimenta dinheiro. Renovação, cancelamento e estorno reais exigem homologação externa. IA e automações extras continuam em planejamento.

## Regras

A simulação de contratação cria empresa, acesso do titular e assinatura. O Essencial inclui os 12 recursos de gestão e a seleção inicial depende do ramo. A mensalidade de R$ 140 é independente do pagamento de vendas da loja.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma solicitação comercial | A pessoa envia o formulário | O fundador recebe o contato para acompanhamento e nenhum acesso operacional é concedido. |
| Uma conta sem assinatura | Confirma a simulação | É criada uma empresa sem dados de demonstração. |
| Uma cobrança com moeda, referência, valor ou estado divergente | Chega a confirmação | A cobrança fica sem quitação confirmada. |

## Implementação e evidência

- **Interface** · [commercial/landing.tsx](../../apps/web/src/features/commercial/landing.tsx) · [commercial/signup.tsx](../../apps/web/src/features/commercial/signup.tsx) · [billing/billing.tsx](../../apps/web/src/features/billing/billing.tsx)
- **Servidor** · [commercial/commercial.controller.ts](../../apps/api/src/modules/commercial/commercial.controller.ts) · [billing/subscription.controller.ts](../../apps/api/src/modules/billing/subscription.controller.ts)
- **Regras e contratos** · [billing/confirmation.ts](../../packages/domain/src/billing/confirmation.ts) · [companies/plans.ts](../../packages/domain/src/companies/plans.ts)
- **Testes relacionados** · [unit/billing.test.mjs](../../tests/unit/billing.test.mjs) · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Contratação e assinatura do SaaS](../../docs/relatorio-funcional.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
