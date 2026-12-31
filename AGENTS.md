# Como trabalhar no Lizzo

Siga a [constituição do Lizzo](.specify/memory/constitution.md) e o [guia de contribuição](CONTRIBUTING.md). Comece pelo [mapa do projeto](ARCHITECTURE.md), depois abra a [especificação do fluxo](specs/README.md), o arquivo que implementa a regra e o teste correspondente. Consulte uma [decisão](docs/decisoes/README.md) quando a mudança atingir mais de uma camada.

## Onde alterar

- `app/` contém apenas entradas do App Router, metadados e composição de páginas e rotas.
- `apps/web/src/features/<área>/` contém a interface. Use `shared/` para recursos usados por várias áreas. Preserve os componentes de base em `design-system/`.
- `apps/api/src/modules/<área>/` contém controladores, autorização, consultas e serviços. Adaptadores de banco, provedores e credenciais ficam no servidor, em `infrastructure/`.
- `packages/contracts/src/` define tipos, esquemas de entrada e formatos compartilhados. `packages/domain/src/` calcula efeitos de negócio sem HTTP, SQL, React ou acesso a variáveis de ambiente.
- Entre workspaces use as exportações `@lizzo/...`. Dentro de cada pacote use imports relativos e `import type` quando só precisar de tipos. O alias `@/` é reservado aos componentes de base da interface.

## Convenções

Use nomes de arquivo em inglês e kebab-case. Um componente React usa PascalCase e um hook começa por `use`. Use `.controller.ts` para entrada HTTP, `.service.ts` para coordenação, `.query.ts` para leitura e `.repository.ts` para persistência. Evite espalhar um novo fluxo por arquivos genéricos. Separe o arquivo quando houver responsabilidades distintas. Comente o motivo de uma regra, uma exceção ou uma restrição de segurança.

Escreva a documentação e as mensagens da interface em português do Brasil. Novos fluxos começam pelo [modelo de especificação](specs/MODELO.md). Inclua exemplo de sucesso, recusa e efeito sobre os dados. Mudanças em decisões estruturais usam o [modelo de ADR](docs/decisoes/MODELO.md).

## Entregas orientadas por especificação

Para um fluxo novo, mantenha `spec.md`, `plan.md` e `tasks.md` na mesma pasta em `specs/`. Use os [modelos do Lizzo](.specify/templates/overrides) e preserve os arquivos originais do kit. Escreva o comportamento, depois a solução técnica e por último as tarefas. Faça a revisão cruzada antes de implementar. Para um fluxo existente, edite a referência vigente. Não misture procedimentos operacionais, decisões técnicas e critérios de aceitação.

Toda alteração de produto deve atualizar na mesma entrega o documento afetado e seus testes. Verifique os links e diferencie evidência local, confirmação em produção e pendência. Um recurso incompleto permanece desligado na API e na interface. Quando visível, indique “Em breve”. O estado local do Spec Kit não define a branch nem autoriza push.

## Invariantes de revisão

1. A sessão e os vínculos determinam as empresas permitidas. Confira a permissão de cada ação, inclusive efeitos em módulos vinculados. O papel SQL de servidor alcança várias empresas.
2. Verifique a revisão e o identificador da requisição antes de gravar. Preserve a gravação conjunta de alterações, autoria e revisão. Uma resposta de pagamento pendente não pode quitar a venda.
3. Mantenha valores em centavos e quantidades conforme a unidade. Diferencie usuário, operador e vendedor. Preserve a separação entre cobrança do plano e pagamento no caixa.
4. Não registre credenciais, cookies, tokens nem dados reais de clientes em testes, exemplos ou commits.

## Conferência

Use npm na raiz. Rode `npm run check` e siga a [matriz de testes](ARCHITECTURE.md#validar-uma-alteração) para os ambientes afetados. Os dois builds usam arquivos gerados em comum. Execute-os em sequência. O push para a branch principal dispara a publicação da aplicação.
