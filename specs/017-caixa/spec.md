# Especificação 017 · Abertura, caixa e fechamento

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O operador abre um caixa autorizado, registra suprimentos e sangrias e confere os valores do turno.

O fechamento é um relatório de conferência. A impressão depende do navegador e do equipamento da loja.

## Regras

O saldo físico pertence ao caixa e à abertura em curso. Os eventos preservam o histórico. Um estorno compensatório gera um novo movimento.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um caixa aberto | Alguém solicita outra abertura no mesmo caixa | O servidor recusa uma segunda abertura simultânea. |
| Dois caixas com saldos diferentes | Um operador tenta retirar mais que o saldo do seu caixa | O saldo do outro caixa não cobre a retirada. |
| Um turno com dinheiro e Pix | O operador encerra o turno | O resumo identifica os meios e separa o saldo físico dos pagamentos eletrônicos. |
| Um turno encerrado com controle de caixa ativo | Uma operação exige movimentação física | É preciso um turno aberto e autorizado. |

## Implementação e evidência

- **Interface** · [cash-register/till.tsx](../../apps/web/src/features/cash-register/till.tsx) · [cash-register/till-dialog.tsx](../../apps/web/src/features/cash-register/till-dialog.tsx)
- **Servidor** · [workspace/operation.service.ts](../../apps/api/src/modules/workspace/operation.service.ts)
- **Regras e contratos** · [finance/till.ts](../../packages/domain/src/finance/till.ts) · [finance/current-till.ts](../../packages/domain/src/finance/current-till.ts)
- **Testes relacionados** · [unit/register.test.mjs](../../tests/unit/register.test.mjs) · [unit/payments.test.mjs](../../tests/unit/payments.test.mjs)
- **Guia de referência** · [Abertura, caixa e fechamento](../../docs/perfis-caixas.md)

Execute `npm run test:unit` para conferir as regras. Os cenários acima também orientam a conferência manual.
