# Especificação 025 · Modelos internos e homologação

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O fundador usa dados fictícios para verificar os fluxos antes de liberar mudanças. As empresas de clientes ficam separadas do ambiente interno.

A homologação pelo painel complementa os testes automatizados. O banco D1 local e o PostgreSQL de produção têm cadastros distintos.

## Regras

O catálogo de cenários define os identificadores válidos. Cada avaliação registra resultado e observação por empresa e cenário. A gravação usa a revisão corrente.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um fundador entra pela primeira vez | O painel carrega | A empresa de demonstração não é aberta automaticamente. |
| Uma empresa de cliente com suporte autorizado | O fundador tenta registrar homologação | A ação continua restrita aos modelos internos. |
| Um cenário marcado como falha | A observação está vazia | O sistema exige a descrição da falha. |
| Um cenário já verificado | O fundador atualiza o resultado | O resultado atual daquele cenário é substituído no ambiente correto. |

## Implementação e evidência

- **Interface** · [acceptance/acceptance.tsx](../../apps/web/src/features/acceptance/acceptance.tsx) · [platform/internal-models.tsx](../../apps/web/src/features/platform/internal-models.tsx)
- **Servidor** · [acceptance/review.service.ts](../../apps/api/src/modules/acceptance/review.service.ts) · [workspace/authorization.ts](../../apps/api/src/modules/workspace/authorization.ts)
- **Regras e contratos** · [acceptance/scenarios.ts](../../packages/contracts/src/acceptance/scenarios.ts)
- **Testes relacionados** · [tests/operations.mjs](../../tests/operations.mjs) · [postgres/netlify.mjs](../../tests/postgres/netlify.mjs)
- **Guia de referência** · [Modelos internos e homologação](../../docs/homologacao.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
