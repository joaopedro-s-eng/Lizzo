# Especificação 019 · Agenda e conflitos de horário

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

A empresa registra horários de atendimento por profissional, com duração em minutos e situação da reserva.

A agenda atual é interna. A sincronização com calendários de terceiros fica fora do fluxo.

## Regras

A verificação considera o mesmo profissional e a mesma data. Um horário cancelado deixa de ocupar a agenda. A edição desconsidera o próprio registro.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um atendimento das 9h às 10h | Outro atendimento do mesmo profissional começa às 9h30 | O servidor recusa a sobreposição. |
| O mesmo atendimento | A próxima reserva começa às 10h | O horário adjacente é aceito. |
| Uma reserva cancelada | Um novo cliente pede o horário liberado | A reserva cancelada não bloqueia a operação. |
| Um atendimento que atravessaria a meia-noite | O profissional tenta salvar | A reserva é recusada. |

## Implementação e evidência

- **Interface** · [records/service-fields.tsx](../../apps/web/src/features/records/service-fields.tsx)
- **Servidor** · [workspace/operation.service.ts](../../apps/api/src/modules/workspace/operation.service.ts)
- **Regras e contratos** · [scheduling/conflicts.ts](../../packages/domain/src/scheduling/conflicts.ts) · [records/save.ts](../../packages/domain/src/records/save.ts)
- **Testes relacionados** · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Agenda e conflitos de horário](../../docs/pdv-configuracoes.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
