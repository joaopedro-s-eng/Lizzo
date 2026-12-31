# Especificação 004 · Fundadores e diretório

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O fundador consulta os responsáveis pelas empresas e cria contas. A entrada inicial mostra a administração da plataforma.

Os modelos internos são ambientes de teste. Não atribuir a empresa de exemplo ao cadastro de quem fundou a plataforma.

## Regras

O papel de fundador é explícito. Criar outro fundador requer a senha de quem está administrando. A senha provisória exige troca antes da primeira sessão.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um fundador sem autorização de suporte | Abre o diretório | Vê dados cadastrais permitidos e nenhuma venda da loja. |
| Um cliente comum | Tenta cadastrar um fundador | A API recusa a operação. |
| Um novo fundador com senha inicial | Tenta entrar diretamente no painel | A troca da senha inicial vem antes do acesso, sem criar vínculo com empresa. |

## Implementação e evidência

- **Interface** · [platform/platform-accounts.tsx](../../apps/web/src/features/platform/platform-accounts.tsx) · [platform/directory.tsx](../../apps/web/src/features/platform/directory.tsx)
- **Servidor** · [platform/accounts.controller.ts](../../apps/api/src/modules/platform/accounts.controller.ts) · [platform/directory.query.ts](../../apps/api/src/modules/platform/directory.query.ts)
- **Regras e contratos** · [workspace/session.ts](../../packages/contracts/src/workspace/session.ts)
- **Testes relacionados** · [tests/platform-accounts.mjs](../../tests/platform-accounts.mjs)
- **Guia de referência** · [Fundadores e diretório](../../docs/segundo-fundador.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
