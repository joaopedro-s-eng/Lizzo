<h1 align="center">
  <img src="docs/imagens/lizzo.svg" width="210" alt="Lizzo">
</h1>

<p align="center">
  <strong>SaaS multiempresa para gestão de comércio e serviços</strong><br>
  Vendas, estoque e financeiro em um só lugar. Cada negócio configura seu próprio painel.
</p>

<p align="center">
  <a href="#demonstração-local"><img alt="Ambiente em homologação" src="https://img.shields.io/badge/status-homologa%C3%A7%C3%A3o-008561?style=flat"></a>
  <a href="package.json"><img alt="Versão do pacote na main" src="https://img.shields.io/github/package-json/v/joaopedro-s-eng/Sistema-gerenciamento-financeiro/main?label=vers%C3%A3o&amp;color=008561"></a>
  <a href="https://github.com/joaopedro-s-eng/Sistema-gerenciamento-financeiro/issues"><img alt="Issues abertas" src="https://img.shields.io/github/issues-raw/joaopedro-s-eng/Sistema-gerenciamento-financeiro?label=issues&amp;color=008561"></a>
</p>

<p align="center">
  <a href="#recursos">Recursos</a> ·
  <a href="#telas-do-sistema">Telas</a> ·
  <a href="#demonstração-local">Testar o Lizzo</a> ·
  <a href="#implantação">Implantação</a> ·
  <a href="#desenvolvimento">Desenvolvimento</a> ·
  <a href="ARCHITECTURE.md">Arquitetura</a> ·
  <a href="#próximos-passos">Próximos passos</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/painel-escuro.png">
  <img src="docs/imagens/painel.png" alt="Visão geral do Mercado Aurora com entradas, saídas, saldo, fluxo de caixa e vendas por categoria">
</picture>

[![Tela de etiquetas de preço do Lizzo](docs/imagens/etiquetas.jpeg)](docs/imagens/etiquetas.jpeg)

## Sobre o Lizzo

Uma barbearia organiza horários e comissões. Um supermercado acompanha a validade dos produtos e imprime etiquetas. Uma pizzaria controla a fila da cozinha e as entregas. Com o **Lizzo**, cada negócio escolhe quais dessas ferramentas aparecem no painel.

O ramo de atividade define os módulos iniciais. Depois, o dono pode ajustar a identidade visual, criar cadastros com campos próprios e ativar ou desativar módulos sem perder os registros.

> [!IMPORTANT]
> **Versão em homologação.** Use dados fictícios. A demonstração local simula a assinatura e os pagamentos. Os comprovantes de venda não têm valor fiscal.

## Recursos

| Área | O que a equipe pode fazer |
| --- | --- |
| [Vendas e caixa](docs/frente-caixa.md) | Ler códigos de barras, vender por peso, calcular troco e conferir o fechamento de cada caixa. |
| [Financeiro e fiado](docs/pdv-configuracoes.md) | Acompanhar contas a pagar e a receber, consultar dívidas por cliente e registrar pagamentos parciais. |
| [Unidades e descontos](docs/unidades-descontos-movimentos.md) | Cadastrar medidas, configurar promoções e ajustar preços no caixa por perfil. |
| [Estoque](docs/entrada-estoque.md) | Dar entrada manualmente ou por XML de NF-e, controlar validades e consultar o saldo de cada [variação de produto](docs/revisao-grade.md). |
| [Migração de cadastros](docs/migracao-firebird.md) | Importar e exportar produtos, clientes e fornecedores. O painel aceita JSON. Com o [conversor hospedado](docs/firebird-hospedado.md) ativado, também lê Firebird 3 e 4 e gera `.fdb` no formato do Lizzo. |
| [Etiquetas](docs/etiquetas.md) | Criar ou importar modelos, montar lotes e imprimir em folha A4 ou bobina. |
| [Agenda, cozinha e logística](docs/pdv-configuracoes.md) | Agendar serviços, acompanhar o preparo de pedidos e organizar entregas. |
| [Equipe e relatórios](docs/perfis-caixas.md) | Definir ações por perfil, identificar operador e vendedor e exportar o [extrato da empresa](docs/unidades-descontos-movimentos.md#3-movimentação-da-empresa). |
| [Atendimento](docs/central-atendimento.md) | Trocar mensagens e anexos com o suporte, receber alertas e avaliar um atendimento encerrado. |

O plano **Essencial** inclui os 12 recursos de gestão e o editor da empresa por **R$ 140/mês**. Para o **Personalizado**, a equipe analisa as solicitações enviadas pelo formulário. As consultas de IA ainda estão desativadas.

## Telas do sistema

As capturas mostram uma instalação local com empresas fictícias. Selecione uma imagem para ampliá-la.

| Administração da plataforma | Módulos da empresa |
| :---: | :---: |
| [![Diretório de empresas, proprietários e permissões de acesso](docs/imagens/plataforma.png)](docs/imagens/plataforma.png) | [![Seleção dos módulos ativos no Mercado Aurora](docs/imagens/modulos.png)](docs/imagens/modulos.png) |
| **Estoque e validades** | **Frente de caixa** |
| [![Lista de produtos com quantidade, preço e alerta de estoque baixo](docs/imagens/estoque.png)](docs/imagens/estoque.png) | [![Itens e total de uma compra no ponto de venda](docs/imagens/caixa.png)](docs/imagens/caixa.png) |

## Demonstração local

Use **Git, Node.js 24 e npm**. O modo local funciona sem credenciais da Netlify ou do Supabase.

```bash
git clone https://github.com/joaopedro-s-eng/Sistema-gerenciamento-financeiro.git
cd Sistema-gerenciamento-financeiro
npm run homologar
```

Se já tiver o repositório, execute apenas `npm run homologar` na raiz. Na primeira execução, o comando instala as dependências, compila a aplicação e prepara o banco local. Aguarde o servidor ficar pronto e abra [o Lizzo no navegador](http://127.0.0.1:5194/).

### Faça uma venda de teste

1. Abra [Administração](http://127.0.0.1:5194/administracao) e cadastre o primeiro fundador com um e-mail de teste e uma senha exclusiva. Se a base já tiver um fundador, entre com a conta existente.
2. Em **Empresas e clientes**, selecione **Mercado Aurora → Abrir ambiente interno**. Essa loja contém produtos e movimentações de exemplo.
3. Abra **Frente de caixa** e, se necessário, clique em **Abrir caixa**. Digite `PRD-001`, `PRD-003`, `PRD-003`, `PRD-005` e `PRD-002`, pressionando **Enter** após cada código. O leite entra duas vezes.
4. Com os preços da amostra original, o total é **R$ 89,38**. Selecione **Finalizar compra → Dinheiro** e informe **R$ 100,00**. Confira o troco de **R$ 10,62** e confirme a venda.
5. Confira o comprovante e a baixa no estoque. Em uma venda fiada, o saldo fica em aberto e a impressão do comprovante de quitação só é liberada após o último recebimento.

### Teste uma empresa do zero

Em outro perfil do navegador, abra [Assinar](http://127.0.0.1:5194/assinar), crie uma conta de cliente, escolha o ramo e confirme a simulação. A empresa começa sem produtos ou vendas de exemplo. Em **Configurações → Módulos**, ajuste a seleção inicial. Volte à sessão do fundador e atualize **Empresas e clientes** para conferir o acesso restrito.

Para encerrar, pressione `Ctrl+C`. Os dados e as imagens ficam em `.wrangler/nexo-local`. Execute o mesmo comando na mesma pasta para retomá-los. Mantenha o servidor local acessível somente neste computador.

## Perfis e personalização

As empresas compartilham o banco de dados. A API verifica a sessão, o vínculo com a empresa e as permissões a cada operação. Cada pessoa pode alternar entre os temas claro e escuro no navegador.

- **Proprietário** — configura marca, cores e módulos da própria empresa. Controla os acessos da equipe e pode autorizar um fundador específico a prestar suporte por até 24 horas. A autorização pode ser encerrada a qualquer momento.
- **Colaborador** — trabalha nos módulos e caixas liberados para seu perfil. O operador do caixa e o vendedor que recebe a comissão podem ser pessoas diferentes.
- **Fundador** — consulta empresas, responsáveis e planos. Para operar uma loja, precisa de um convite com permissões específicas ou de suporte autorizado pelo dono. A gestão dos acessos continua com o proprietário.

Em **Administração → Contas → Nova conta**, um fundador pode criar contas comuns e outros fundadores após confirmar a própria senha. A pessoa cadastrada troca a senha inicial no primeiro acesso. Consulte os [fluxos de acesso](docs/fluxos.md) e o [guia de contas e fundadores](docs/segundo-fundador.md).

## Implantação

O Lizzo usa React e TypeScript nos dois ambientes. Cada instalação mantém suas próprias contas e seus dados.

- **No computador**, o Vinext compila a aplicação e o Wrangler executa o servidor com D1 e R2 locais.
- **Na homologação compartilhada**, a Netlify executa o Next.js. Somente o servidor se conecta ao PostgreSQL no Supabase, no esquema privado `lizzo_app`.

1. Siga o [guia de instalação na Netlify com Supabase](supabase/servidor/README.md). Em uma base existente, faça backup e aplique apenas as [migrações pendentes, em ordem](docs/homologacao.md#4-dados-antigos-e-plano-de-atualização-do-postgresql).
2. Em uma base nova, provisione o primeiro fundador com `npm run supabase:admin` conforme o guia. Guarde as credenciais e o SQL gerado fora do Git.
3. Configure a conexão de homologação em `.env.lizzo.local` e execute `npm run supabase:check`. Na Netlify, configure as variáveis no ambiente correto e confira o [arquivo de build](netlify.toml).
4. Após o deploy, valide o login, a separação entre duas empresas e a revogação de suporte com o [roteiro de homologação](docs/homologacao.md).

> [!WARNING]
> O push para a `main` dispara o deploy do código na Netlify. **As migrações SQL são aplicadas separadamente.** Reexecutar o script `02_senha.sql` troca a senha de conexão do servidor.

<details>
<summary>Cuidados ao atualizar uma instalação existente</summary>

- Confira as etapas [08](supabase/servidor/08_segundo_fundador.sql) e [09](supabase/servidor/09_contas_painel.sql) para habilitar o cadastro de fundadores pelo painel. Preserve o titular existente. O esquema alternativo em `supabase/migrations` não é usado por este servidor.
- Mantenha os segredos do banco fora das prévias de código. Nunca habilite o cadastro inicial de fundador com `NEXO_HML_INIT` em um endereço público. A configuração em `.openai/hosting.json` pertence à prévia privada original.
- Antes de abrir o acesso a clientes, revise o [tratamento de dados](docs/privacidade.md), os registros de auditoria e o plano de restauração do banco e das imagens.

</details>

### Integrações

| Recurso | O que é necessário |
| --- | --- |
| [Firebird no painel](docs/firebird-hospedado.md) | Publicar o conversor em Docker e configurar a Netlify. Até a ativação, a opção `.fdb` aparece como “Em breve”. A transferência em JSON funciona de forma independente. |
| [Login com Google](docs/google.md) | Configurar o provedor no Supabase Auth e as URLs de retorno. Contas existentes vinculam o Google em **Meu perfil**. |
| [Recuperação de senha](docs/recuperacao.md) | Configurar o remetente e testar a entrega do link de uso único. |
| [Pix da loja](docs/frente-caixa.md#6-pix-por-empresa) | Integrar uma conta da empresa e conferir o recebimento no banco. Gerar o QR Code, por si só, não confirma a venda. |
| [WhatsApp](docs/central-atendimento.md) | Conectar o número da plataforma à Meta para receber e responder mensagens pela central. O chat interno funciona de forma independente. |

## Desenvolvimento

<a href="package.json"><img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-387842?logo=nodedotjs&amp;logoColor=white"></a>
<a href="tsconfig.json"><img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&amp;logoColor=white"></a>
<a href="netlify.toml"><img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-171717?logo=nextdotjs&amp;logoColor=white"></a>
<a href="supabase/servidor/README.md"><img alt="PostgreSQL no Supabase" src="https://img.shields.io/badge/PostgreSQL-Supabase-356488?logo=postgresql&amp;logoColor=white"></a>

O Lizzo é um monólito modular com quatro workspaces npm. A interface e a API são publicadas juntas. A conversão de arquivos Firebird é um serviço opcional. Use o [mapa de arquitetura](ARCHITECTURE.md) para localizar a tela, o contrato, a regra e o serviço de cada fluxo. O [catálogo de especificações](specs/README.md) reúne os critérios de aceitação e aponta os testes correspondentes.

Depois de baixar a reorganização, execute `npm run install:ci` na raiz para vincular os quatro pacotes. A mudança de pastas não exige SQL nem alterações nas variáveis da Netlify.

Abra [Lizzo.code-workspace](Lizzo.code-workspace) no VS Code. Com as dependências instaladas, execute os comandos em sequência. Os builds do Vinext e do Next.js geram tipos na mesma pasta.

```bash
npm run check
npm run build
npm run test:hml
npm run test:netlify
```

O comando `check` verifica arquitetura, documentação, tipos, lint, regras e configuração. Com Docker, `npm run test:fdb` valida o conversor avulso e `npm run test:fdb:cloud` exercita localmente a versão para hospedagem. Use `npm run test:sql-guide` para conferir os exemplos do manual de consultas em um PostgreSQL 16 descartável.

A suíte `test:hml` usa uma base D1 temporária. A suíte `test:netlify` compila o Next.js e usa um PostgreSQL local descartável. Ela requer Linux, PostgreSQL 16 e `pg_virtualenv`. Nenhuma das duas precisa de credenciais do banco hospedado.

### Desenvolvimento com apoio de IA

Os colaboradores do Lizzo definem as regras do negócio, desenham os fluxos, desenvolvem e integram o código. A IA auxilia na escrita de especificações e guias, na análise de arquitetura, na criação de scripts e testes e na elaboração de propostas de código e refatoração. A equipe revisa as mudanças e decide o que publicar. O [guia de uso de IA](docs/uso-de-ia.md) explica como registrar essa colaboração e proteger os dados das empresas.

### Documentação técnica

- [Consultas e manutenção no Supabase](docs/consultas-supabase.md) · [Instalação do banco](supabase/servidor/README.md)
- [Fluxo de contribuição e Spec Kit](CONTRIBUTING.md) · [Princípios do projeto](.specify/memory/constitution.md)
- [Revisão da versão e pendências](docs/revisao-integrada.md) · [Testes, atualização e reversão](docs/homologacao.md)
- [Operação do PDV](docs/pdv-atendimento.md) · [Leitor de código de barras](docs/codigo-de-barras.md) · [Perfis e caixas](docs/perfis-caixas.md)
- [Privacidade e tratamento de dados](docs/privacidade.md) · [Banco sob demanda](docs/banco-sob-demanda.md)
- [Critérios de aceitação por fluxo](specs/README.md) · [Decisões de arquitetura](docs/decisoes/README.md) · [Convenções do código](AGENTS.md)

## Próximos passos

- [ ] Verificar a posse do e-mail no cadastro com senha e habilitar autenticação em dois fatores para fundadores.
- [ ] Testar carga, restauração de backups e reversão antes do piloto com uma empresa.
- [ ] Validar leitores, impressoras e recebimentos Pix com os equipamentos e o banco da loja.
- [ ] Homologar renovação, cancelamento e estorno da assinatura do SaaS, separados dos pagamentos no caixa.
- [ ] Implementar emissão fiscal e validar as [integrações previstas](docs/integracoes.md). O estoque já importa XML de NF-e.
- [ ] Definir as automações do plano Personalizado e os limites de uso da IA por empresa.

## Suporte e contribuições

Para pedir ajuda dentro do Lizzo, o dono da empresa pode abrir **Atendimento** sem liberar a operação da loja. Para relatar um problema no código, abra uma [issue](https://github.com/joaopedro-s-eng/Sistema-gerenciamento-financeiro/issues) com o ambiente, o perfil, os passos para reproduzir e o resultado esperado. Use exemplos fictícios e remova credenciais e dados pessoais das capturas.

Siga o [guia de contribuição](CONTRIBUTING.md). Para entregas amplas, prefira uma branch a partir da `main` e um pull request em rascunho. Atualize os testes e a documentação do fluxo. Ao alterar permissões, inclua um teste que comprove o bloqueio de acesso por outra empresa.

## Licença e créditos

O repositório não declara uma licença de código aberto para o Lizzo. Consulte os responsáveis pelo projeto antes de reutilizar ou distribuir o código.

A leitura pela câmera utiliza [ZXing](https://github.com/zxing-js/browser). A consulta de produtos usa os catálogos do [Open Food Facts](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/), com dados sob [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Os componentes de terceiros mantêm suas licenças, incluindo [shadcn](vendor/shadcn-tailwind-4.13.0.LICENSE.md) e o [plugin do Vite](scripts/vite/sites-vite-plugin.LICENSE).
