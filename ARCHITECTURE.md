# Arquitetura do Lizzo

O Lizzo é um **monólito modular**. Quatro workspaces npm separam o código. Um único aplicativo publica as páginas e a API na mesma origem. A pasta `app/` é a entrada que o Next.js e o Vinext reconhecem. Somente a conversão opcional de arquivos Firebird depende de outro serviço quando feita pelo painel.

[Especificações por fluxo](specs/README.md) · [Convenções](AGENTS.md) · [Decisão e migração](docs/decisoes/0002-monolito-modular.md) · [Abrir mapa em tamanho real](docs/imagens/arquitetura.svg)

![Do navegador ao banco. A interface chama as rotas HTTP, a API autoriza e grava, e as duas usam domínio e contratos.](docs/imagens/arquitetura.svg)

## Onde mexer

| Se a mudança envolve | Comece por | Limite |
| --- | --- | --- |
| URL, metadados, estilos globais ou verbo HTTP | [app](app) | Entradas dos frameworks. A implementação fica nos workspaces. |
| Tela, interação ou estado visual | [apps/web/src/features](apps/web/src/features) | Uma pasta por fluxo. Use [shared](apps/web/src/shared) para contexto, cliente HTTP, tema e controles compartilhados. Os componentes de base ficam em [design-system](apps/web/src/design-system). |
| Sessão, autorização, consultas e gravação | [apps/api/src/modules](apps/api/src/modules) | Recarregar as permissões no servidor. Toda referência a um registro pertence à empresa autorizada. |
| Banco, Google, e-mail, catálogos e canais | [apps/api/src/infrastructure](apps/api/src/infrastructure) | Credenciais e protocolos externos permanecem no servidor. |
| Formato de entrada, resposta ou esquema Zod | [packages/contracts/src](packages/contracts/src) | Os formatos podem ser usados pelas duas aplicações. O pacote não importa o domínio. |
| Cálculo e regras de negócio | [packages/domain/src](packages/domain/src) | Recebe dados, calcula e devolve o resultado. Não abre conexões nem lê cookies. |

Os imports entre pacotes passam pelas exportações `@lizzo/...`. A web e a API podem importar domínio e contratos. O domínio só depende dos contratos e das bibliotecas declaradas. O [teste de arquitetura](tests/architecture.mjs) verifica os limites e ciclos de execução, inclusive em importações dinâmicas.

## Como acompanhar uma venda

1. O [caixa](apps/web/src/features/checkout/checkout.tsx) monta a cesta e usa a [cotação](packages/domain/src/sales/pricing.ts). O [cliente HTTP](apps/web/src/shared/http/client.ts) envia o comando com um identificador de requisição.
2. [POST /api](app/api/route.ts) delega ao [controlador](apps/api/src/modules/workspace/workspace.controller.ts). Ele valida sessão, empresa, operador e [permissões](apps/api/src/modules/workspace/authorization.ts). A [verificação de revisão](apps/api/src/modules/workspace/revision.query.ts) detecta conflitos e repetições.
3. O [serviço da operação](apps/api/src/modules/workspace/operation.service.ts) consulta os registros atuais. O [domínio](packages/domain/src/operations/transact.ts) valida a [entrada](packages/contracts/src/operations/input.ts), recalcula a [venda](packages/domain/src/sales/sell.ts) e reúne estoque, financeiro e caixa em memória.
4. A [verificação do pagamento](apps/api/src/modules/payments/payment-gate.service.ts) pode devolver uma cobrança pendente antes da gravação da venda. O [fiado](specs/016-fiado/spec.md) permanece em aberto até a quitação. A geração de um QR não confirma o crédito.
5. A API confere a validade do suporte e registra a [autoria](apps/api/src/modules/workspace/audit.service.ts). O [lote](apps/api/src/modules/workspace/commit.repository.ts) associa operação, alterações e revisão. A [consulta de sessão](apps/api/src/modules/workspace/session.query.ts) filtra os dados da resposta conforme os módulos permitidos.

## Limites entre empresas

O PostgreSQL usa o esquema privado `lizzo_app`. A política [server_only](supabase/servidor/01_instalar.sql) permite ao papel restrito do servidor atuar em várias empresas. A API aplica a separação por loja. [getOrg](apps/api/src/modules/companies/companies.repository.ts) confere o identificador entre os vínculos válidos antes da operação. Consultas por registro também devem incluir o identificador da empresa.

O diretório de empresas expõe dados administrativos. Acesso operacional de fundador requer [autorização temporária do titular](specs/005-empresas/spec.md). O chat tem [regras próprias](specs/022-atendimento/spec.md). O suporte deve respeitar o escopo de todos os efeitos da ação.

## Instalação, ferramentas e ambientes

| Parte | Código | Como funciona |
| --- | --- | --- |
| Host da Netlify | [next.config.ts](next.config.ts) e [netlify.toml](netlify.toml) | Next.js com webpack, saída em `.next` e adaptador [PostgreSQL](apps/api/src/infrastructure/database/postgres.ts). |
| Homologação local | [vite.config.ts](vite.config.ts), [worker](worker) e [scripts](scripts) | Vinext e Wrangler com [D1 e R2 locais](apps/api/src/infrastructure/database/worker.ts). O comando `homologar` mantém os dados em `.wrangler/nexo-local`. |
| Esquemas | [drizzle](drizzle), [modelo D1](apps/api/src/infrastructure/database/d1/schema.ts) e [supabase/servidor](supabase/servidor) | O D1 tem migrações próprias. O PostgreSQL usa os scripts numerados do servidor. [supabase/migrations](supabase/migrations) contém uma alternativa de estudo. |
| Conversão de cadastros | [tools/firebird](tools/firebird) e [transferência](apps/web/src/features/transfer/transfer.tsx) | A API autoriza o navegador a enviar uma cópia ao [conversor hospedado](docs/firebird-hospedado.md). A loja confirma a prévia antes de gravar pela API. O conversor avulso continua disponível. |
| Recursos e manutenção | [public](public), [scripts](scripts), [tests](tests), [docs](docs) e [specs](specs) | Recursos públicos, tarefas de operação, evidências automatizadas, guias e critérios de aceitação. |

A conexão depende do build. O servidor importa `@lizzo/api/runtime` para que o webpack possa selecionar o adaptador PostgreSQL. Um login da base hospedada não aparece no D1 local. A reorganização não exige migração SQL.

## Validar uma alteração

Execute os comandos na raiz do repositório. Após clonar ou trocar de uma branch anterior aos workspaces, rode `npm run install:ci`. O projeto usa apenas o lockfile da raiz. Para trabalhar na interface, rode `npm run homologar`.

| Verificação | Comando | O que observar |
| --- | --- | --- |
| Revisão local | `npm run check` | Arquitetura, links, tipos, lint, suítes unitárias e configuração sem acesso ao banco hospedado. |
| Um pacote | `npm run typecheck --workspace @lizzo/web` | Troque o pacote por `@lizzo/api`, `@lizzo/domain` ou `@lizzo/contracts` conforme a alteração. |
| D1 | `npm run build` e depois `npm run test:hml` | Worker e base temporária. |
| PostgreSQL | `npm run test:netlify` | Build Next.js e cluster descartável. Requer PostgreSQL 16 e `pg_virtualenv`. Não publica o site. |
| Conversor | `npm run test:fdb` e `npm run test:fdb:cloud` | Validam as duas formas de conversão em Docker. |
| Manual SQL | `npm run test:sql-guide` | Exercita as consultas e a reversão dos exemplos em PostgreSQL descartável. |

Execute os builds em sequência. Eles compartilham arquivos gerados. Antes de publicar, consulte a [lista de homologação](docs/homologacao.md). A publicação na `main` aciona a Netlify.
