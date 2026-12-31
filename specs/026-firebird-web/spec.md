# Especificação 026 · Firebird no painel do titular

**Situação** · Em homologação local, desligada por padrão. [Índice](../README.md) · [Plano](plan.md) · [Tarefas](tasks.md)

## Necessidade e limite

O titular quer transferir cadastros diretamente no site sem instalar software no computador da loja. O formato e a gravação seguem a [especificação 024](../024-transferencia/spec.md). A conversão hospedada é opcional. Não há sincronização contínua, acesso ao arquivo em uso da loja ou execução de SQL fornecido pelo usuário.

## Histórias e critérios de aceitação

### US1 · Trazer uma base de outro sistema (P1)

| Dado | Quando | Então |
| --- | --- | --- |
| Serviço desligado ou incompleto | O titular abre a tela e tenta chamar a API | O controle indica “Em breve”, a API recusa a conversão e o JSON permanece utilizável. |
| Um titular com uma cópia compatível | Seleciona o arquivo | A tela informa o destino. Nenhum byte da base sai do dispositivo antes do comando de envio. |
| Duas lojas na mesma tabela | O titular mapeia a coluna de empresa e fornece o código | A prévia mostra apenas os registros filtrados. O código é obrigatório quando há coluna selecionada. |
| Cadastro já importado | O titular reenvia a mesma base | O saldo não é duplicado. Sem confirmação, nenhum lote é gravado. |
| Colaborador, fundador em suporte ou titular de outra empresa | Solicita uma autorização diretamente | A API recusa a solicitação, inclusive com o recurso ligado. |

### US2 · Gerar uma base compatível (P1)

| Dado | Quando | Então |
| --- | --- | --- |
| Exportação e Relatórios ativos | O titular escolhe categorias e confirma a geração | O navegador baixa um arquivo Firebird 3 com os dados selecionados. |
| Nenhum cadastro selecionado | O titular baixa o modelo vazio | As três tabelas existem sem dados fictícios. |
| O serviço falha ou não responde | O titular tenta converter | A operação é encerrada sem gravar dados. O pacote JSON permanece disponível. |

## Requisitos

- **FR-001** · Autorizar por sessão, empresa, titularidade, ação, módulos e conteúdo. Exigir nova autorização a cada envio. Não incluir credenciais da loja no pedido externo.
- **FR-002** · Aceitar uma cópia restaurada de Firebird 3 ou 4 de até 128 MiB. Ler somente tabelas e colunas compatíveis. Descartar a cópia ao encerrar cada operação.
- **FR-003** · Aplicar os mesmos limites do pacote JSON. A prévia antecede a confirmação e a API do Lizzo revalida cada lote.
- **FR-004** · Tratar o código de empresa da origem e o vínculo da sessão no Lizzo separadamente. O titular confere a origem. O servidor limita o destino.

## Critérios de sucesso

- **SC-001** · Importar o exemplo, gerar uma base e reimportá-la resulta em três cadastros e uma única entrada de estoque.
- **SC-002** · A amostra com duas lojas e um campo calculado retorna apenas o contato filtrado e nenhum campo calculado.
- **SC-003** · Com a chave de ativação desligada, nenhuma tentativa do navegador inicia uma conversão e a API não emite autorização.

## Implementação e evidência

- [Importação](../../apps/web/src/features/transfer/firebird-import.tsx), [mapeamento](../../apps/web/src/features/transfer/firebird-mapping.tsx) e [cliente](../../apps/web/src/features/transfer/firebird-client.ts).
- [Contrato](../../packages/contracts/src/transfer/firebird.ts), [associações](../../packages/domain/src/transfer/mapping.ts) e [autorização](../../apps/api/src/modules/transfer/firebird.controller.ts).
- [Serviço](../../tools/firebird/cloud/server.py), [permissões](../../tests/operations.mjs), [regras](../../tests/unit/transfer.test.mjs) e [conversão em contêiner](../../tests/firebird-hosted.mjs).
- [Publicação, teste de aceite e reversão](../../docs/firebird-hospedado.md). A homologação remota continua pendente.
