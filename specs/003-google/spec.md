# Especificação 003 · Login e vínculo com Google

**Situação** · Em homologação. [Voltar ao índice](../README.md)

## Necessidade e limite

O usuário pode entrar com uma identidade Google verificada. O vínculo com uma conta já existente requer autenticação na própria conta.

Os testes usam um provedor simulado. Homologar o retorno HTTPS real em cada ambiente.

## Regras

O servidor controla a URL de retorno e consome o pedido de autorização uma vez. A identidade do provedor e o endereço de e-mail têm papéis distintos.

## Critérios de aceitação

| Dado | Quando | Então |
| --- | --- | --- |
| Um projeto sem provedor configurado | A tela consulta a disponibilidade | O acesso por senha continua disponível. |
| Uma conta local com o mesmo e-mail | A pessoa entra com Google pela primeira vez | O e-mail coincidente não vincula a conta automaticamente. |
| Um retorno cancelado, expirado ou repetido | O navegador chega à rota de retorno | O servidor recusa a sessão e preserva a conta existente. |

## Implementação e evidência

- **Interface** · [auth/google-access.tsx](../../apps/web/src/features/auth/google-access.tsx)
- **Servidor** · [auth/google-login.service.ts](../../apps/api/src/modules/auth/google-login.service.ts)
- **Regras e contratos** · [google/google.provider.ts](../../apps/api/src/infrastructure/google/google.provider.ts)
- **Testes relacionados** · [tests/google.mjs](../../tests/google.mjs)
- **Guia de referência** · [Login e vínculo com Google](../../docs/google.md)

As suítes `npm run test:hml` e `npm run test:netlify` exercitam o fluxo em bancos locais descartáveis. Os cenários acima também orientam a conferência manual.
