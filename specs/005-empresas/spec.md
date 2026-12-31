# Especificação 005 · Isolamento e suporte temporário

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O dono decide qual fundador pode acessar a operação da sua empresa. Cada consulta e gravação da API exige contexto de empresa autorizado.

O diretório, o atendimento por mensagem e a operação da loja têm permissões próprias. Não há política RLS específica por loja nesta versão.

## Regras

A sessão determina os vínculos possíveis. O identificador recebido seleciona um deles. A política server_only permite ao papel do servidor consultar linhas de várias empresas. O filtro por loja e as permissões ficam na API.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Duas lojas com produtos de mesmo nome | Uma conta seleciona a empresa sem vínculo | A API recusa a leitura e a gravação. |
| Dois fundadores habilitados | O titular autoriza um deles por 24 horas | Só o fundador escolhido entra no escopo autorizado. Ele não gerencia os acessos da loja. |
| Um atendimento autorizado | O titular revoga o vínculo ou o prazo expira | A próxima tentativa de operar é bloqueada. O titular pode revogar mesmo com revisão antiga. |

## Implementação e evidência

- **Interface** · [settings/support-access.tsx](../../apps/web/src/features/settings/support-access.tsx) · [Revalidação do acesso](../../apps/web/src/features/workspace/use-access-monitor.ts)
- **Servidor** · [companies/companies.repository.ts](../../apps/api/src/modules/companies/companies.repository.ts) · [companies/support-access.service.ts](../../apps/api/src/modules/companies/support-access.service.ts) · [workspace/authorization.ts](../../apps/api/src/modules/workspace/authorization.ts)
- **Regras e contratos** · [companies/permissions.ts](../../packages/domain/src/companies/permissions.ts)
- **Testes relacionados** · [tests/operations.mjs](../../tests/operations.mjs) · [postgres/isolamento.sql](../../tests/postgres/isolamento.sql)
- **Guia de referência** · [Isolamento e suporte temporário](../../docs/privacidade.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
