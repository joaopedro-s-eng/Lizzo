# Lizzo · Fluxos e permissões

Este documento descreve a versão para **homologação com dados fictícios**. Para preparar uma atualização, consulte o [roteiro de validação e implantação](homologacao.md). O [guia de privacidade](privacidade.md) detalha dados, riscos e medidas pendentes.

## 1. O que acontece depois do login

| Perfil ou situação | Primeira tela | Acesso concedido |
| --- | --- | --- |
| Visitante | Página comercial | Pode conhecer o sistema, enviar um pedido comercial ou iniciar cadastro e login. |
| Titular do Lizzo | Empresas e clientes | Consulta o diretório cadastral, sem abrir operações. Os modelos internos e os pedidos comerciais têm abas próprias. |
| Administrador com convite de empresa | Empresas e clientes | O filtro Com acesso autorizado mostra os vínculos aceitos. Abrir com convite dá acesso apenas aos módulos liberados. |
| Fundador com suporte temporário | Empresas e clientes | Em uma loja autorizada pode configurar e operar os módulos. O dono mantém o controle dos acessos. |
| Dono da empresa | Ambiente da empresa | Personalização completa da própria loja, equipe e suporte temporário. |
| Colaborador | Empresa autorizada | Somente os módulos liberados para ele. O seletor permite mudar entre empresas autorizadas. |
| Usuário autenticado sem empresa | Tela de acesso limitado | Pode abrir o perfil, ver o plano ou trocar de conta. Um convite válido permite ingressar em uma empresa. |
| Quem abriu um link de convite | Confirmação de convite após login | Vinculação somente depois de aceitar. Voltar descarta o convite pendente nesse navegador. |

Em [Administração → Contas](segundo-fundador.md), qualquer fundador ativo pode criar uma conta comum ou outro fundador após confirmar a própria senha. A conta criada só recebe sessão após trocar a senha inicial. Nenhuma empresa é vinculada automaticamente. `stage_admin` é a fonte dessa permissão. O cargo escrito no perfil e o endereço digitado no navegador não promovem ninguém. Visitar `/administracao` com uma conta de cliente mantém os direitos dessa conta.

### Acesso com Google

O [login pelo Supabase Auth](google.md) e a senha usam as mesmas permissões. Uma conta existente exige sessão e senha para vincular o mesmo e-mail. O administrador continua definido por `stage_admin`. No primeiro acesso de uma conta comum sem vínculos, a tela explica como abrir o convite do gestor e oferece o plano. Ao desvincular o Google, a conta precisa confirmar sua senha e as demais sessões são encerradas.

### Separação aplicada no servidor

- Antes, consultar a sessão do fundador podia criar o Mercado Aurora e selecionar uma empresa. A condição de proprietário também abrangia empresas marcadas como `platform`.
- Agora, a consulta inicial do administrador devolve um resumo. Não contém vendas, estoque, pessoas convidadas, imagens, extratos ou dados de homologação da empresa. O servidor ignora a última loja salva no navegador para essa conta.
- Para clientes, a última empresa só é reaberta se continuar na lista autorizada. Um pedido explícito para um identificador proibido recebe HTTP 403. A API aplica a verificação também a gravações e imagens.
- O titular da assinatura precisa ter acesso vinculado à empresa. Ele pode convidar, limitar e remover outras pessoas, sem remover o próprio vínculo pela gestão da equipe. Quem recebe um convite não herda esse direito.
- O fundador não pode simular uma compra com a própria conta. Para testar a contratação, use uma conta separada de cliente.

## 2. Empresas, modelos internos e clientes

**Empresas e clientes.** A busca ignora acentos e considera empresa, segmento ou nome do responsável. A lista inclui clientes, vínculos a revisar e o Mercado Aurora interno. O filtro Com acesso autorizado destaca os acessos disponíveis. A interface pagina de oito em oito sobre a resposta resumida do servidor. Use Atualizar lista para buscar as alterações feitas em outra sessão.

**Proprietário cadastrado.** É a pessoa ligada à assinatura em `subscriptions.account`. Essa referência comercial não comprova titularidade jurídica. A janela de detalhes é de leitura e mostra nome, representação, segmento, plano, situação, mensalidade e cadastro quando disponíveis. E-mail, telefone, equipe, vendas, estoque e extratos não fazem parte da consulta do diretório. Sem um titular identificável, a linha pede revisão. Nenhuma empresa é transferida automaticamente.

**Mercado Aurora.** A linha com a marca Ambiente interno aparece sem vínculo pessoal e fora da contagem de clientes. A primeira abertura cria o espaço com dados fictícios. As seguintes recuperam a mesma amostra, inclusive edições de teste. Ela não admite convite. Voltar à plataforma ou recarregar encerra a visualização.

**Modelo interno.** Use Novo modelo, informe um nome e escolha Supermercado, Barbearia, Pizzaria, Serviços, Loja ou Personalizado. O sistema cria uma configuração sem cadastros. Em Personalização, altere marca, categoria, cores, módulos e campos. Desativar um módulo preserva seu histórico. Duplicar copia a configuração sem equipe, imagens, operações ou cadastros. Use um modelo interno separado para testar convites. Um modelo interno é um laboratório da equipe Lizzo. Não insira dados de clientes reais nele.

**Plano Essencial.** A pessoa entra por Assinar, cria a conta ou usa uma existente, informa empresa e categoria, confirma a simulação e entra no ambiente vazio. A referência de preço é R$ 140 por mês. Nenhum valor é cobrado. A operação cria empresa, assinatura simulada e acesso do gestor na mesma transação. Repetir mantém a empresa da conta. Os 12 recursos de gestão estão incluídos. A seleção inicial segue o ramo escolhido. A área Configurações permite ao dono configurar módulos, nomes, campos, marca e cores. Desativar preserva os registros e remove a permissão correspondente da equipe e dos convites pendentes. Reativar exige redistribuir essa permissão em Acessos. Hoje há uma assinatura simulada por conta. Convites para outros ambientes são independentes.

**Suporte do fundador.** Na própria loja, só o dono pode usar Acessos → Autorizar suporte → escolher o fundador → Autorizar por 24 horas. O servidor confirma a conta selecionada e substitui o convite ou acesso anterior dela nesta empresa. Os demais fundadores não herdam a autorização. O fundador atualiza Empresas e clientes, abre os detalhes e escolhe Abrir com suporte autorizado. Pode configurar a marca, os campos e módulos e operar os registros. O dono mantém a gestão da equipe e vê até dez alterações e autorizações recentes. Encerrar suporte bloqueia novas requisições. O prazo também é verificado no servidor. Um convite comum jamais libera Personalização.

**Homologação.** A aba fica no painel principal do fundador. Selecione um exemplo ou modelo interno e abra o roteiro para registrar ou exportar resultados. Empresas de clientes ficam fora do seletor, mesmo com suporte autorizado.

**Pedido comercial.** Consultar Personalizado registra contato, empresa, segmento e necessidades. Na aba Comercial, o titular consulta até 100 pedidos recentes e altera a situação entre Nova, Em contato e Concluída. Esse formulário não cria empresa, não compartilha a operação e não dispara e-mail. O Personalizado mantém o mesmo catálogo. A diferença prevista é a eficiência das rotinas e a quantidade de tokens de IA. Não há consumo real de tokens.

**Convite comum.** Em Acessos, o gestor informa o nome do convite, e-mail e módulos. O link pode ser usado uma vez durante 24 horas por uma conta com o e-mail correspondente. O cadastro direto com senha ainda não verifica a posse da caixa. Envie o link por canal privado e use apenas dados de teste. O convite permite consultar **e operar** os módulos escolhidos. O vínculo aceito continua até revogação. Para encerrar um convite aceito, remova o acesso. As requisições seguintes serão bloqueadas. A tela confere o acesso ao recuperar foco e a cada 30 segundos durante o uso. As consultas periódicas param na aba oculta ou após 90 segundos sem interação. Ao retomar, há nova conferência. A revogação não recolhe cópias exportadas.

## 3. Meu perfil e recuperação

O administrador abre Meu perfil no topo do painel. Dentro de uma empresa, use o menu do avatar. O nome de exibição e o cargo pertencem à pessoa que está conectada. O e-mail é somente leitura. O cargo é descritivo e não muda permissões. Os registros de consumidores do módulo Clientes são separados dos perfis de login.

A pessoa salva o próprio nome e cargo. A lista de proprietários e os acessos aceitos passam a mostrar o nome atualizado quando recarregados. O nome do convite pendente e os registros históricos não são reescritos. Não existe fila para outra pessoa aprovar ou editar dados pessoais. A atualização de banco encerra os pedidos pendentes anteriores sem aplicar as propostas.

Na tela de entrada, escolha **Esqueci minha senha**. Já conectado, escolha **Meu perfil → Enviar link de redefinição**. A regra vale também para o fundador. A nova senha só pode ser definida com o link de uso único. O [guia de recuperação](recuperacao.md) explica configuração, limites e teste.

## 4. Aparência

O seletor próximo ao topo oferece Claro e Escuro na página pública, no login, no plano, na administração e no sistema. A escolha fica no navegador com a chave `lizzo-theme`. Ela se mantém após recarregar e sair, inclusive se outra pessoa usar o mesmo navegador. Em um novo navegador o padrão é claro. A preferência antiga de alto contraste migra automaticamente para Escuro. Os tons de destaque do modo escuro priorizam legibilidade e preservam a cor cadastrada da empresa para o modo claro. Fotografias e produtos não são invertidos.

## 5. Operações existentes

| Área | Fluxo disponível em homologação | Limite ou dependência |
| --- | --- | --- |
| Vendas e caixa | Venda por unidade ou peso, [fiado com baixa parcial](pdv-configuracoes.md#venda-fiado-e-troco), caixa, liquidação e estorno | Baixas e efeitos entre módulos variam de acordo com os módulos habilitados. Nenhuma transação bancária é executada. |
| [Importar e exportar](migracao-firebird.md) | Em Configurações, o titular escolhe um pacote, revisa a prévia e confirma a empresa. Para `.fdb`, o [conversor hospedado](firebird-hospedado.md) exige ativação e consentimento. O JSON funciona de forma independente. | Cadastros de produtos, clientes e fornecedores. Conflitos bloqueiam o lote. A transferência não substitui o backup do banco. |
| Estoque e logística | Produtos, [etiquetas](etiquetas.md), [entrada manual e por XML de NF-e](entrada-estoque.md), movimentos, alertas, fornecedores e entregas | Validade, lotes e relações com fornecedores dependem das permissões. Imagens privadas de até 4 MB por arquivo. |
| Serviços e alimentação | Agenda com controle de conflitos, comissões e fila de cozinha | Dependem dos módulos e dados de teste selecionados. |
| Relatórios | Indicadores, filtros de período e exportação de dados permitidos | O arquivo exportado sai da proteção de sessão. Use registros fictícios. |
| Homologação | Oito cenários, registro de resultado e exportação de evidências | Somente nos ambientes internos. As últimas 15 operações mostradas não compõem uma auditoria integral. |
| IA | O módulo pode ser configurado no modelo | A consulta externa continua desativada no servidor. |

## 6. Contratos úteis para manutenção

| Rota | Regra aplicada |
| --- | --- |
| `GET /api/auth` e `POST /api/auth` | Disponibilidade, login, cadastro e saída. Ações de recuperação `recover`, `recover-me`, `check-reset` e `reset`. A antiga ação `password` é recusada. Cadastro inicial do administrador somente em modos autorizados. |
| `GET /api/auth/google` e `POST /api/auth/google` | Disponibilidade e vínculo da própria conta. Iniciar login, vincular ou desvincular com senha. |
| `GET /api/auth/google/callback` | Consome a tentativa uma única vez e confere a identidade antes de autorizar o retorno. |
| `GET /api` | Resumo da plataforma ou sessão operacional conforme a identidade. `preferred` é uma preferência de usuário comum. |
| `GET /api?id=…` | Sessão de ambiente autorizado. `access` verifica escopo e `image` exige direito sobre a empresa e a imagem. |
| `POST /api` | Ambiente interno e criação de modelos restritos ao fundador. Convites e operações verificam permissões. Personalização verifica o dono da assinatura ou suporte ativo. Só o dono da loja emite ou encerra suporte. A revisão evita sobrescrever mudanças concorrentes. |
| `GET /api/perfil` | Retorna o perfil da própria sessão. A antiga consulta de pedidos é recusada. |
| `POST /api/senha` | Troca a senha do próprio perfil interno de gestão ou operação. A senha da conta exige recuperação por e-mail. |
| `POST /api/perfil` | Só aceita `save`, nome e representação. O servidor determina a conta pela sessão. Rejeita identificador de destino, e-mail, senha e ações de aprovação. |
| `/api/comercial` | Formulário público, assinatura simulada da própria conta e gestão de pedidos comerciais pelo titular. |

Os dados de sessão têm resposta privada sem cache. As operações autenticadas validam a sessão no servidor. No fluxo web, os pedidos de escrita exigem o cabeçalho próprio da aplicação e conferem a origem informada pelo navegador.

## 7. Próximos fluxos, em ordem sugerida

1. **Identidade.** Homologar o retorno real do Google, validar a entrega do link de recuperação, verificar a caixa postal no cadastro com senha e exigir segundo fator para administradores.
2. **Equipe e suporte.** Separar leitura de escrita, adicionar validade ao convite comum já aceito, motivo e histórico detalhado. O suporte do fundador já tem autorização explícita, validade e revogação. Cada fundador usa credenciais individuais.
3. **Entrega personalizada.** Formalizar o responsável pela empresa. Aplicar uma versão de modelo aprovada pelo cliente sem copiar dados operacionais. Exibir diferenças, registrar aceite e permitir reverter a configuração sem perder registros.
4. **Privacidade e segurança.** Implementar as pendências descritas no guia de privacidade, com teste de restauração, revisão independente de autorização e registro de decisões antes de qualquer uso real.
5. **Integrações.** Planejar cobrança e conciliação em ambiente de testes, notificações idempotentes, emissão e cancelamento fiscal, renovação e suspensão. Avaliar IA separadamente com escopo mínimo e autorização por empresa. Esses fluxos ainda não estão ativos.
