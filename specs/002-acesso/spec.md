# Especificação 002 · Conta, sessão e recuperação

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

Uma pessoa autentica a própria conta e recupera o acesso sem expor se um e-mail está cadastrado. A API valida a sessão e só emite o cookie após concluir as verificações.

O envio real depende de um remetente configurado. O cadastro comum ainda não comprova a posse do e-mail.

## Regras

A sessão dura até oito horas. Novas senhas aceitam 6 a 128 caracteres e exigem algum conteúdo além de espaços. A troca obrigatória de uma senha provisória é um fluxo separado.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Uma senha incorreta | O usuário tenta entrar | O servidor recusa a entrada e contabiliza a tentativa. |
| Um endereço cadastrado e outro desconhecido | Ambos pedem recuperação com remetente configurado | A resposta pública é neutra nos dois casos. |
| Um link válido de recuperação | Dois navegadores confirmam a troca | Somente um conclui. O link vence em 15 minutos e as sessões anteriores são encerradas. |

## Implementação e evidência

- **Interface** · [auth/login.tsx](../../apps/web/src/features/auth/login.tsx)
- **Servidor** · [auth/login.service.ts](../../apps/api/src/modules/auth/login.service.ts) · [auth/recovery.service.ts](../../apps/api/src/modules/auth/recovery.service.ts) · [auth/session.service.ts](../../apps/api/src/modules/auth/session.service.ts)
- **Regras e contratos** · [auth/password-policy.mjs](../../packages/contracts/src/auth/password-policy.mjs)
- **Testes relacionados** · [tests/operations.mjs](../../tests/operations.mjs)
- **Guia de referência** · [Conta, sessão e recuperação](../../docs/recuperacao.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
