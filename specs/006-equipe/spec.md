# Especificação 006 · Equipe e perfis de operação

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O dono define quem pode operar o terminal, quais ações estão liberadas e quais caixas podem ser usados.

A trilha de operações é parcial. Não a apresente como registro de todas as leituras e atividades.

## Regras

O cadastro de profissional, o vínculo de uma conta por convite e o perfil protegido por senha são distintos. O autor autenticado da ação e o profissional comissionado podem ser pessoas diferentes.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma pessoa cadastrada na Equipe | Seu cadastro é salvo | Nenhuma credencial de acesso é emitida automaticamente. |
| Um operador com acesso à venda e sem desconto | Tenta ajustar o total por requisição direta | A API recusa o ajuste. |
| Um caixa atribuído a um perfil | O dono tenta desativar o perfil | O sistema exige retirar a atribuição antes de desativá-lo. |
| Uma aba com um perfil antigo | O terminal muda de operador e a aba salva | A operação é recusada e pede atualização. |

## Implementação e evidência

- **Interface** · [team/operators.tsx](../../apps/web/src/features/team/operators.tsx) · [team/staff-dialog.tsx](../../apps/web/src/features/team/staff-dialog.tsx)
- **Servidor** · [team/team.service.ts](../../apps/api/src/modules/team/team.service.ts) · [team/operator.controller.ts](../../apps/api/src/modules/team/operator.controller.ts) · [workspace/audit.service.ts](../../apps/api/src/modules/workspace/audit.service.ts)
- **Regras e contratos** · [team/operators.ts](../../packages/contracts/src/team/operators.ts)
- **Testes relacionados** · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Equipe e perfis de operação](../../docs/perfis-caixas.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
