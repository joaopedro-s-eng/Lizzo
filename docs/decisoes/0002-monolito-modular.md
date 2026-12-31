# ADR 0002 · Monólito modular com workspaces npm

**Estado** · Adotada na base local em 30/12/2026. A publicação depende da revisão da equipe.

## Contexto

A árvore anterior misturava páginas, formulários e acesso ao servidor em `app/`. Em `lib/`, uma mesma unidade reunia regras de venda, estoque, recebimento e estorno. A rota principal tinha 1.135 linhas e o arquivo da lista de cadastros, 1.901. Era difícil localizar o ponto de alteração e saber quais consumidores poderiam ser afetados.

A Netlify executa o Next.js na raiz. A homologação local usa Vinext e um Worker. Ambos descobrem as mesmas rotas. Login, OAuth, cookies, imagens, convites e chamadas do navegador dependem de uma única origem. A operação de venda precisa coordenar estoque, títulos, caixa, revisão e autoria em uma gravação consistente.

## Decisão

Usar um monorepositório com workspaces npm, um arquivo de dependências travadas e uma implantação por ambiente. A camada `app/` continua responsável pela descoberta de URLs, metadados, estilos globais e delegação. O código de produto reside nos quatro [workspaces](../../ARCHITECTURE.md).

- A interface chama a API por HTTP. A API verifica sessão, empresa, perfil e permissões. Ambas podem consumir contratos e regras sem dependência da plataforma.
- O domínio recebe registros e devolve alterações em memória. A API resolve dependências externas e confirma o lote. O núcleo mantém regras de datas e geração de identificadores compatíveis com navegador, Node e Worker.
- O servidor importa `@lizzo/api/runtime`. O build padrão do Worker usa D1 e R2. O [build Next.js](../../next.config.ts) substitui esse módulo pelo adaptador PostgreSQL. O pacote da API inclui adaptadores específicos do Next e do Worker.
- Os workspaces fornecem o código TypeScript para os dois builds da raiz. Cada pacote verifica seus tipos separadamente. O roteamento HTTP permanece no mesmo processo da aplicação em cada ambiente.

## Alternativas consideradas

| Alternativa | Benefício | Custo neste projeto |
| --- | --- | --- |
| Mover o host inteiro para uma pasta nova | Raiz menor | Mudaria a descoberta das rotas, o diretório de build, recursos estáticos, scripts de homologação e configuração de publicação. |
| Servidor Node independente | Implantação e escala próprias | Exigiria outro serviço, mudança de origem ou proxy e revisão de autenticação, implantação e observabilidade. |
| Apenas reorganizar pastas sem pacotes | Mudança inicial pequena | Dependências de servidor e navegador permaneceriam misturadas no mesmo manifesto. |

## Migração e verificação

1. Comparar as rotas e os métodos públicos. Extrair controladores e adaptadores preservando os caminhos públicos.
2. Agrupar telas por fluxo e extrair as partes reutilizáveis. Manter a ordem de estilos e a abertura sob demanda do caixa e das etiquetas.
3. Centralizar tipos e esquemas. Separar as regras por operação, com um contexto de alterações compartilhado em cada comando.
4. Conferir os imports, a instalação limpa, as suítes unitárias e o mesmo fluxo nos dois ambientes. Seguir o [roteiro técnico](../../ARCHITECTURE.md#validar-uma-alteração).
5. Para mesclar uma branch antiga, identificar o fluxo pelo [índice](../../specs/README.md), portar a diferença ao arquivo atual e repetir o teste. Evitar recriar implementações antigas em `app/` ou `lib/`.

## Consequências e reversão

A organização aumenta o número de arquivos e exige instalação pela raiz para criar os vínculos npm. Uma alteração de contrato pode exigir atualização coordenada dos consumidores. A API ainda usa SQL diretamente em alguns serviços e controladores especializados. Novas consultas compartilhadas devem ficar junto ao módulo responsável.

A reorganização não muda o esquema, a política RLS, o formato dos registros, os cookies ou os endpoints. Se uma incompatibilidade impedir a publicação, mantenha o artefato anterior ou restaure o conjunto anterior de fontes, configuração e lockfile em uma branch de revisão, reinstale pela raiz e repita os testes. Não reaplique as migrações nem redefina senhas por causa da mudança de pastas.
