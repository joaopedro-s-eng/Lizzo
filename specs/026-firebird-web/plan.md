# Plano 026 · Firebird no painel do titular

**Data** · 31/12/2026 · [Especificação](spec.md) · [Decisão 0003](../../docs/decisoes/0003-firebird-hospedado.md)

## Escopo técnico

O painel solicita uma autorização ao Lizzo e envia os bytes diretamente ao conversor. A API confere a sessão e as opções da empresa. O contêiner abre uma cópia temporária e devolve catálogo, pacote ou arquivo. A transferência de registros reutiliza a validação e a gravação em lotes da especificação 024.

## Conferência da constituição

- [x] Fluxo JSON existente preservado e conversão opcional.
- [x] Contratos compartilhados, processamento nativo isolado e autorização no servidor.
- [x] Destino informado antes do envio. A cópia inclui a base inteira, mesmo com filtro de empresa.
- [x] Roteiro de ativação, testes e reversão documentados.

## Execução e testes

1. Verificar a permissão na API e testar empresa errada, suporte e ausência de sessão.
2. Validar o contrato entre Node e Python com dados descartáveis. Provar a rejeição de conteúdo alterado, repetição e origem diferente.
3. Reutilizar a prévia e o salvamento. Testar o caminho desligado, o fluxo completo e a reimportação.
4. Repetir no domínio de homologação antes de liberar a produção. Validar volume, memória, tempo, política de registros do provedor e descarte.

## Ativação e reversão

Use o [guia de operação](../../docs/firebird-hospedado.md). Nenhuma migração SQL. Desligar o recurso e republicar bloqueia novas autorizações. A reversão não apaga lotes já importados.
