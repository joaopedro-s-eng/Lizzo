# Lizzo · Revisão da integração na main

28 de dezembro de 2026 · Homologação local com dados fictícios

A atualização inclui [controle de pagamento, Pix e impressão térmica](frente-caixa.md), [som dos avisos do suporte](central-atendimento.md#avisos-no-canto-da-tela) e [cadastro de contas e fundadores pelo painel](segundo-fundador.md). O Pix real exige uma integração bancária por empresa. A conferência de cartão, boleto e transferência continua manual. Os comprovantes são não fiscais.

## O que mudou para cada perfil

| Perfil | Caminho | Resultado e limite |
| --- | --- | --- |
| Fundador | Administração → Empresas e clientes | Consulta empresas e proprietários. Para operar uma loja, depende de autorização do dono e das permissões concedidas. A homologação permanece nos ambientes internos. |
| Titular da loja | Configurações → Módulos e Funções | O Essencial inclui os recursos de gestão. O ramo define a seleção inicial. O titular pode ativar ou desativar funções e ajustar a identidade visual. Há bloqueios para caixa aberto e fiado pendente. |
| Equipe | Equipe → Perfis de acesso | O titular define perfis, módulos, ações e caixas. O segundo login identifica o operador. O vendedor associado à comissão pode ser outra pessoa. |
| Usuário da conta | Meu perfil | Edita o próprio nome e cargo. A recuperação da conta usa um link por e-mail. Credenciais internas de operador e de gestão são separadas. |
| Todos | Escolher tema | Claro ou Escuro. A preferência antiga de alto contraste migra para Escuro. |

## Testes operacionais e limites

| Área | Verificado em homologação | O que ainda exige validação ou desenvolvimento |
| --- | --- | --- |
| [Frente de caixa](frente-caixa.md) | Compra por etapas, consulta por SKU e GTIN, venda por peso, troco, fiado, valor recebido e comprovante vinculado à venda. | Leitor e impressora físicos precisam de teste na loja. O comprovante não tem valor fiscal. |
| [Grade](revisao-grade.md) | Saldos independentes, recebimento, venda e estorno da combinação escolhida. | Rever ajustes fracionários de unidades, arquivamento com saldo e combinações equivalentes escritas com espaços diferentes. |
| [Estoque](entrada-estoque.md) | Entrada manual em lote e por XML de NF-e, revisão antes de gravar, custo, saldo, histórico, GTIN, variações, duplicidade e recusa de lote inválido. | O XML serve para recebimento. Não há transmissão, autorização nem cancelamento de documento na SEFAZ. Exige conferir embalagem e unidade. |
| [PDV e fiado](pdv-configuracoes.md#venda-fiado-e-troco) | SKU sem distinção de caixa, venda por peso, avulso com Enter, limite de estoque, troco, baixas parciais, filtro de vencidos, quitação mista e estorno. | Pix consulta uma conta integrada. Os demais meios exigem conferência manual. Faltam o parcelamento com vários vencimentos, a conciliação de pagamentos abandonados e o reembolso automático. |
| [Etiquetas](etiquetas.md) | Modelos por loja, edição dos campos, impressão em lote, PDF em A4 e formato individual, importação de arte e de JSON. | Conferir escala, contraste, material e leitura física de cada modelo. Imagens e PDFs são fundos fixos. |
| [Atendimento](central-atendimento.md) | Encerramento pelo suporte, avaliação única de uma a cinco estrelas pelo titular e novo atendimento com histórico preservado. Rascunhos separados ao alternar conversas na central. O aviso da conversa já visível não cobre a digitação. O compositor ficou acessível em telas pequenas. | Validar microfone, captura de tela, integração Meta e entrega externa em ambiente autorizado. O histórico carregado é limitado. |
| [Conta e acesso](fluxos.md) | Login, logout, autorização temporária, revogação, isolamento, recuperação e Google com provedores de teste. | Conferir os endereços de retorno, remetente e links de recuperação reais. Testar revogação e restauração com o volume estimado. |
| [Caixa e relatórios](perfis-caixas.md) | Turnos, sangria, suprimento, histórico, indicadores e exportação CSV conforme o perfil. | Validar carga e políticas de retenção. Relatórios agendados por e-mail e importação genérica de planilhas continuam pendentes. |
| [Assinatura](pdv-configuracoes.md#assinatura-e-pagamentos) | Simulação mensal e validações locais do pagamento da assinatura. | O checkout requer configuração própria. Não há cobrança recorrente ou integração bancária do caixa comprovada nesta revisão. |
| Assistente | O módulo existe no catálogo. | Provedor, limites de tokens, medição de uso, custos e automações ainda precisam de implementação e aceite. |

O chat manteve o desenho existente. O registro da venda conserva o valor original e cada recebimento fica separado no Financeiro. A integração preserva a regra da conta principal que exige redefinição por e-mail. Os testes de permissão e isolamento são evidência técnica de homologação. A avaliação de privacidade, retenção, contratos e bases legais continua necessária antes do uso com dados pessoais reais.

## Evidências da revisão local

- Os 27 testes unitários passaram, assim como a verificação de configuração, a checagem de tipos e os dois builds. O lint registrou nove avisos sobre imagens e navegação, sem erros.
- No navegador, o caixa somou R$ 12,90 de Pix simulado, R$ 5 em espécie e R$ 13,70 no débito. A impressão de quitação do fiado de R$ 18,70 ficou bloqueada até a segunda baixa. O fechamento exibiu R$ 31,60 de entradas e R$ 5 de saldo físico. O aviso do chat soou uma vez e respeitou a preferência de silenciar.
- A migração 08 foi aplicada mais de uma vez em PostgreSQL temporário. Os testes confirmaram as duas contas, a preservação do primeiro fundador, a recuperação por e-mail de teste, a seleção de suporte por pessoa e o limite antigo de duas vagas antes da etapa 09. No navegador, o dono da loja escolheu o segundo fundador e encerrou o acesso.
- A etapa 09 permite novos fundadores. Os testes com D1 e PostgreSQL temporários cobrem cadastro de contas, confirmação de senha, recusa de e-mail repetido, primeiro acesso e isolamento entre empresas. A suíte PostgreSQL verifica também a reaplicação da migração e a concessão e revogação do suporte ao terceiro fundador.
- A homologação verificou uma base D1 isolada, sua restauração e a versão Next.js em PostgreSQL 16 temporário. A verificação de migração comparou o conteúdo persistido e os identificadores dos registros antes e depois da atualização.
- No Chrome, uma entrada por XML elevou o saldo de 1 para 4 unidades. A entrada manual seguinte levou o saldo a 10. O cenário de estorno misto terminou com diferença de R$ 0,00 no fechamento.
- O PDF de 15 etiquetas ocupou duas folhas A4. A página individual foi renderizada a 300 dpi e a leitura digital do EAN-13 coincidiu com o cadastro. A impressão física permanece pendente.
- A migração da preferência antiga de tema e a alternância entre Claro e Escuro foram conferidas nas seis páginas de acesso.

## Como repetir a verificação

Use Node.js 24 e as dependências do arquivo de lock. Os testes integrados criam bases temporárias. O último requer PostgreSQL 16 e `pg_virtualenv`.

```sh
npm ci
npm run typecheck
npm run lint
npm run test:unit
npm run test:db-config
npm run build
npm run test:hml
npm run test:netlify
```

- O build local usa Vinext, D1 e armazenamento de arquivos local. O build da Netlify usa Next.js e o adaptador de PostgreSQL. Mantenha os imports do adaptador em `@lizzo/api/runtime` para que a substituição de build funcione.
- A rotina de preparação copia o worker do PDF.js da dependência instalada durante o build. O arquivo gerado não precisa ser versionado.
- Para conferência manual, rode `npm run homologar` e siga os roteiros de [estoque](entrada-estoque.md), [etiquetas](etiquetas.md), [caixa](perfis-caixas.md) e [homologação](homologacao.md). Use uma loja fictícia.

## Antes de enviar para o GitHub

1. Confirme o backup e a versão do banco. O push na main aciona o projeto conectado da Netlify. O deploy não executa SQL.
2. Em uma instalação já atualizada até a etapa 05, confira no [guia do servidor](../supabase/servidor/README.md) se faltam [06, mídias do atendimento](../supabase/servidor/06_midias_atendimento.sql), [07, caixa do WhatsApp](../supabase/servidor/07_whatsapp.sql), [08, segunda vaga de fundador](../supabase/servidor/08_segundo_fundador.sql) ou [09, contas pelo painel](../supabase/servidor/09_contas_painel.sql). Aplique somente as pendentes, em ordem e em consultas separadas. Não recrie o titular ou a senha do banco. Etiquetas e baixas parciais usam os registros atuais.
3. Com a conexão segura configurada, `npm run supabase:check` reconhece 13 tabelas antes de 07 e 14 depois. A etapa 06 só altera os tipos de mídia. Na Netlify, revise as variáveis do ambiente de produção e a branch de publicação.
4. Revise a lista do commit. Mantenha segredos, backups, dados de clientes e variáveis locais fora do Git. Confira os dois builds e só então envie a main.
5. Após a publicação, verifique o commit exibido na Netlify e teste login, saída, tema, impressão, uma baixa parcial e seu estorno com dados fictícios. Confira também uma segunda conta sem acesso à loja.
6. Se uma regressão aparecer, interrompa as operações afetadas. Preserve a versão do banco e os registros novos. Observe o [plano de retorno](decisoes/0001-etiquetas-e-fiado.md#consequências-e-reversão) antes de restaurar um deploy antigo com fiados abertos.

## Como documentar as próximas mudanças

Para uma regra que afeta vários módulos, use uma especificação curta antes do código. A [especificação de etiquetas](../specs/001-etiquetas/spec.md) serve de modelo. Registre necessidade, perfis, limites, exemplos de aceite, casos de falha, tarefas e evidências de teste. O [Spec Kit do GitHub](https://github.com/github/spec-kit) é opcional para organizar esse fluxo. Não há dependência da ferramenta no build.

Quando a escolha afetar persistência, acesso, custos ou reversão, escreva um [registro de decisão arquitetural](https://adr.github.io/) com estado, contexto, decisão, alternativas e consequências. Veja a [ADR 0001](decisoes/0001-etiquetas-e-fiado.md). Uma decisão posterior pode substituir a anterior preservando o histórico.

Para uma correção pequena, basta registrar como reproduzir, o resultado esperado e um teste de regressão. Para uma integração externa, acrescente um roteiro de operação com variáveis sem valores, ambiente de teste, tratamento de indisponibilidade e procedimento de reversão.
