# Especificação 009 · Clientes, fornecedores e comissões

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

A loja mantém seus contatos e atribui vendas a clientes e profissionais. O histórico continua consultável após arquivar cadastros.

Um contato não é uma conta. Não confundir comissão calculada com pagamento de folha.

## Regras

O sistema resolve referências dentro dos registros da empresa. A venda registra a autoria e calcula a comissão sobre o valor líquido quando as condições do módulo são atendidas.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um cliente de outra empresa | A venda informa o identificador desse cliente | O vínculo é recusado. |
| Um profissional com perfil ativo vinculado | O dono tenta arquivá-lo | Primeiro precisa desativar ou desvincular o acesso. |
| Uma venda com desconto e profissional comissionado | A venda é registrada | O desconto reduz a base de comissão e o vendedor é preservado. |
| Uma conta sem acesso a Clientes | A API devolve registros de venda | A projeção omite os dados de comprador protegidos pelo módulo. |

## Implementação e evidência

- **Interface** · [records/records.tsx](../../apps/web/src/features/records/records.tsx) · [records/record-details.tsx](../../apps/web/src/features/records/record-details.tsx)
- **Servidor** · [workspace/session.query.ts](../../apps/api/src/modules/workspace/session.query.ts) · [workspace/operation.service.ts](../../apps/api/src/modules/workspace/operation.service.ts)
- **Regras e contratos** · [records/save.ts](../../packages/domain/src/records/save.ts) · [sales/sell.ts](../../packages/domain/src/sales/sell.ts)
- **Testes relacionados** · [unit/discounts.test.mjs](../../tests/unit/discounts.test.mjs) · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Clientes, fornecedores e comissões](../../docs/perfis-caixas.md)

Execute `npm run test:unit` para conferir as regras. As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
