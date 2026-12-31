# Tarefas 026 · Firebird no painel do titular

[Especificação](spec.md) · [Plano](plan.md)

## US1 · Importar

- [x] T001 [US1] Definir limites e mapeamentos em `packages/contracts/src/transfer/firebird.ts`.
- [x] T002 [US1] Conferir sessão, vínculos e módulos em `apps/api/src/modules/transfer/firebird.controller.ts`.
- [x] T003 [US1] Processar uma cópia temporária por operação em `tools/firebird/cloud/`.
- [x] T004 [US1] Integrar leitura, seleção, prévia e confirmação em `apps/web/src/features/transfer/`.
- [x] T005 [US1] Cobrir recusa da API e isolamento da empresa em `tests/operations.mjs`.

## US2 · Exportar

- [x] T006 [US2] Gerar o modelo vazio e a exportação selecionada em `apps/web/src/features/transfer/transfer.tsx`.
- [x] T007 [US2] Validar o arquivo de retorno e o reenvio com dados fictícios em `tests/firebird-hosted.mjs` e no navegador.

## Revisão e entrega

- [x] T008 Conferir o caminho desligado e a prévia JSON. Validar o mapeamento em 390 e 1320 pixels.
- [x] T009 Documentar publicação, custos a avaliar, dados temporários e retorno ao JSON.
- [ ] T010 Responsável pela implantação deve validar o serviço HTTPS real e o limite de upload do provedor. Bloqueia ativação.
- [ ] T011 Titular de homologação deve conferir contagens, vínculos e saldos com uma cópia autorizada do sistema de origem. Bloqueia migração da loja.

## Dependências

T001 antecede T002 e T003. A integração da tela depende dessas duas etapas. T010 e T011 podem permanecer abertas no PR enquanto a funcionalidade estiver bloqueada por padrão e os testes locais passarem.
