# Especificação 011 · Unidades e fracionamento

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O titular define unidades específicas da loja e indica se aceita frações. Cadastro, entrada e venda seguem o mesmo catálogo.

Uma compra em fardos e venda em unidades avulsas exigiria uma regra de conversão ainda não prevista.

## Regras

Símbolos são normalizados para comparação. Unidades predefinidas e siglas reservadas não podem ser duplicadas. As embalagens não convertem o estoque automaticamente.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma unidade inteira como fardo | O caixa tenta lançar meia unidade | A operação é recusada. |
| Uma unidade fracionável | A quantidade tem três casas decimais | O registro é aceito se respeitar os demais limites. |
| Uma unidade usada por produto | O titular tenta removê-la ou trocar a regra de fracionamento | A API recusa uma alteração incompatível. |

## Implementação e evidência

- **Interface** · [inventory/unit-settings.tsx](../../apps/web/src/features/inventory/unit-settings.tsx)
- **Servidor** · [companies/configuration.service.ts](../../apps/api/src/modules/companies/configuration.service.ts)
- **Regras e contratos** · [inventory/units.ts](../../packages/contracts/src/inventory/units.ts) · [inventory/units.ts](../../packages/domain/src/inventory/units.ts)
- **Testes relacionados** · [unit/inventory.test.mjs](../../tests/unit/inventory.test.mjs)
- **Guia de referência** · [Unidades e fracionamento](../../docs/unidades-descontos-movimentos.md)

Execute `npm run test:unit` para conferir as regras. Os cenários acima também orientam a conferência manual.
