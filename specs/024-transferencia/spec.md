# Especificação 024 · Migração de cadastros e Firebird

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O titular importa ou exporta produtos, clientes e fornecedores. O conversor local abre uma cópia Firebird e permite associar tabelas e colunas ao modelo Lizzo.

A atomicidade vale por lote. Lotes anteriores confirmados permanecem gravados. No modo local, o FDB fica no computador do titular. A [opção hospedada](../026-firebird-web/spec.md) usa cópias temporárias no serviço de conversão. O banco do SaaS permanece o mesmo.

## Regras

O pacote versionado aceita até 10 mil registros e 10 MB. Cada gravação admite até 400 registros. O servidor revalida os dados e a revisão da empresa. Fornecedores precedem produtos vinculados.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma base externa com colunas diferentes | O usuário seleciona o mapeamento | O conversor inclui somente os campos escolhidos e compatíveis. |
| Um pacote com identificadores da empresa de origem ou campos desconhecidos | O titular solicita a prévia | O formato inválido é recusado. |
| Um lote com uma linha inválida | A empresa tenta gravá-lo | Nenhum item daquele lote é aplicado. |
| Um lote já aplicado | O titular repete a importação | Os saldos não são somados novamente. |

## Implementação e evidência

- **Interface** · [transfer/transfer.tsx](../../apps/web/src/features/transfer/transfer.tsx)
- **Servidor** · [workspace/dispatch.service.ts](../../apps/api/src/modules/workspace/dispatch.service.ts)
- **Regras e contratos** · [transfer/packet.ts](../../packages/contracts/src/transfer/packet.ts) · [transfer/plan.ts](../../packages/domain/src/transfer/plan.ts) · [firebird/server.mjs](../../tools/firebird/server.mjs)
- **Testes relacionados** · [unit/transfer.test.mjs](../../tests/unit/transfer.test.mjs) · [tests/firebird.mjs](../../tests/firebird.mjs)
- **Guia de referência** · [Migração de cadastros e Firebird](../../docs/migracao-firebird.md)

Execute `npm run test:unit` para conferir as regras. Para o conversor, rode também `npm run test:fdb` com Docker. Os cenários acima também orientam a conferência manual.
