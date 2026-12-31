# Especificação 007 · Módulos, aparência e cadastros personalizados

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O dono adapta o painel ao ramo da empresa. Um fundador só configura a loja com autorização de suporte e permissão para configurar.

Os módulos personalizados oferecem campos tipados. A criação de lógica executável pelo cliente fica fora do editor.

## Regras

Os módulos incluídos no plano e a seleção visível são conceitos separados. Desativar um recurso preserva os registros. Reativar não restaura automaticamente os acessos removidos.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma empresa com o módulo de IA visível | O usuário abre o assistente em homologação | A consulta fica indisponível. A API também rejeita a operação e nenhum dado segue para um provedor. |
| Um módulo com dados e um convidado | O titular desativa e reativa o módulo | O histórico reaparece e o acesso retirado exige nova revisão. |
| Uma configuração sem Estoque | Alguém habilita Validades | O esquema recusa a combinação. Comissões também exige Vendas e Equipe. |
| Um caixa aberto | O titular tenta desativar o caixa | A alteração é recusada até o fechamento. |
| Um campo de um módulo personalizado | A empresa muda outro módulo | As configurações válidas e os registros anteriores são preservados. |

## Implementação e evidência

- **Interface** · [settings/configuration.tsx](../../apps/web/src/features/settings/configuration.tsx) · [settings/custom-module.tsx](../../apps/web/src/features/settings/custom-module.tsx) · [Disponibilidade do assistente](../../apps/web/src/features/assistant/ask-ai.tsx)
- **Servidor** · [companies/configuration.service.ts](../../apps/api/src/modules/companies/configuration.service.ts) · [Permissões da sessão](../../apps/api/src/modules/workspace/session.query.ts)
- **Regras e contratos** · [companies/config.ts](../../packages/contracts/src/companies/config.ts) · [companies/modules.ts](../../packages/domain/src/companies/modules.ts)
- **Testes relacionados** · [tests/operations.mjs](../../tests/operations.mjs) · [unit/companies.test.mjs](../../tests/unit/companies.test.mjs)
- **Guia de referência** · [Módulos, aparência e cadastros personalizados](../../docs/relatorio-funcional.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
