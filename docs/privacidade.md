# Lizzo · Privacidade desde a concepção

**Parecer técnico para homologação.** O sistema ganhou controles de acesso, minimização e correção de dados. Esses controles não certificam conformidade com a LGPD. Antes de receber dados reais, a equipe precisa definir as finalidades, os agentes responsáveis, as bases legais, os contratos e os procedimentos de atendimento e segurança.

## 1. Responsabilidade por finalidade

A empresa contratante tende a decidir o que fazer com cadastros de consumidores, funcionários e fornecedores. Quando a Lizzo processa esses dados seguindo instruções da empresa, pode atuar como operadora. Para as decisões próprias de cadastro de usuários, segurança, suporte e contatos comerciais, a Lizzo pode exercer o papel de controladora. Esta é uma hipótese de trabalho a validar para cada tratamento e contrato. O termo “titular do Lizzo” usado no sistema designa o administrador da plataforma. Na LGPD, titular é a pessoa natural a quem os dados se referem.

Consulte o [guia da ANPD sobre agentes de tratamento](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/Segunda_Versao_do_Guia_de_Agentes_de_Tratamento_retificada.pdf) e a [Lei 13.709/2018](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), em especial os arts. 5º a 11, 15 a 19, 33, 37, 39, 41 e 46 a 49.

## 2. Inventário inicial

| Conjunto | Uso e acesso atuais | Limite a resolver |
| --- | --- | --- |
| Contas | Nome, representação, e-mail, identificador, sal e hash. Cada usuário consulta e edita apenas o próprio perfil. A API não divulga sal ou hash. | Validar e-mail no cadastro e definir retenção após encerramento. |
| [Contas do painel](segundo-fundador.md) | A lista inclui fundadores e contas criadas pelo painel. Ela mostra nome, e-mail parcialmente oculto, data, autor e situação. O painel não exibe senhas. | Conferir o destinatário antes do cadastro e entregar a senha inicial por canal privado. Definir política de revisão e revogação de contas administrativas. |
| [Login Google](google.md) | Supabase Auth e Google processam identidade, nome, e-mail e identificador. O Lizzo registra um resumo único por identidade. A tentativa local vale dez minutos e contém um resumo de sessão quando há vínculo. | Rever operadores, regiões e retenção de ambos os serviços. Tratar o resumo como dado pessoal. Evitar logs de códigos e URLs de retorno. Desvincular no Lizzo não apaga o cadastro no provedor. |
| Sessões e tentativas | Cookie HttpOnly, identificador de sessão em resumo criptográfico no servidor, vínculo, vencimento e contadores. Sessão de oito horas. | Avaliar prazos, encerramento remoto e MFA. Revisar coleta de endereços e registros da infraestrutura. |
| Recuperação | A conta armazena o resumo e o vencimento do token. O provedor de envio recebe o destinatário e a mensagem com o link. | Rever contrato, retenção e acesso aos registros do provedor. Desligar rastreamento de links e evitar telemetria com o conteúdo da mensagem. |
| Diretório do fundador | Nome e cargo do assinante, empresa, categoria, estado do plano, valor e data. Nenhum acesso automático a vendas, colaboradores ou estoque. | Documentar a finalidade de gestão contratual. Limitar quem recebe o papel de plataforma. Paginar no servidor antes de escalar. |
| Prospecção comercial | Nome, e-mail, empresa, segmento, telefone opcional e texto da solicitação, disponíveis ao titular na aba Comercial. | Publicar aviso no ponto de coleta, reduzir campos e definir descarte. Evitar dados sensíveis em texto aberto. |
| Empresas e equipe | Empresa, configuração, usuário, nome e e-mail de convite, módulos e situação. A equipe é administrada pelo gestor. | Convites aceitos persistem até revogação. Separar consulta e operação e limitar duração do suporte. |
| Registros e imagens | Dados de clientes, vendas, estoque, financeiro, agenda, pessoal e arquivos de cada ambiente. A API controla empresa e módulos. | Mapear campos personalizados, vínculos entre registros, exportações e anexos. Revisar necessidade de cada campo e de acessos indiretos. |
| Operações e homologação | Ações, autor, revisão, horário, observações e resultado de cenários. | Nem toda leitura, exportação, visualização de imagem ou decisão gera histórico independente. Não inserir documentos ou senhas em observações. |
| Preferências locais | Tema por navegador, identificador da última empresa para conta comum e token de convite pendente na sessão da aba. | Em dispositivos compartilhados, sair da conta, fechar a sessão e tratar arquivos baixados separadamente. |

A migração de recuperação remove os dados propostos nos pedidos pendentes e encerra a fila. O link vence após 15 minutos mesmo sem limpeza. Uma nova emissão substitui o resumo anterior. O uso bem-sucedido o apaga e revoga sessões. Planejar descarte de resumos vencidos, registros de suporte e cópias de segurança.

## 3. Limites técnicos importantes

- O administrador do aplicativo não recebe acesso universal às empresas. Uma pessoa que possua a credencial do banco, acesso privilegiado ao Supabase ou poder de publicar código de servidor tem outra capacidade técnica. Restrinja essas permissões, aplique MFA e use contas individuais.
- A RLS do esquema privado `lizzo_app` restringe a comunicação aos papéis configurados. O servidor usa `lizzo_server` com política ampla entre empresas. A separação por empresa está na API. Uma segunda camada de isolamento por empresa no banco e testes independentes ainda são recomendados.
- Após a etapa 04, o servidor pode atualizar nome, representação, sal, hash, resumo e vencimento do link. A etapa 05 permite atualizar o vínculo Google e consumir tentativas de login. A conta de serviço não pode atualizar e-mail, ID, os pedidos antigos ou a tabela administrativa. A autorização individual é validada pela API.
- A autorização de suporte é exclusiva do dono da loja. Dura até 24 horas e substitui o acesso anterior do fundador naquela empresa. Permite editar configuração, consultar, exportar e alterar registros. O fundador não administra os vínculos da equipe. Encerrar interrompe novas requisições, sem recolher arquivos já baixados. O histórico mostra as dez últimas alterações do fundador e decisões de suporte. Leituras e exportações ainda não contam com auditoria integral.
- Uma autorização na empresa permite executar operações nos módulos concedidos. Não use um convite amplo de suporte como se fosse consulta somente de leitura. O status de perfil não altera esses vínculos.
- A alteração do nome muda a identificação cadastral no diretório e nos acessos aceitos. Não reescreve notas nem documentos históricos.
- Erros de acesso não incluem dados de outras empresas. Não registre credenciais, cookies, links de convite ou o conteúdo integral de requisições. Verifique separadamente os logs de hospedagem, banco, suporte e CI.
- Dados arquivados, amostras, ambientes antigos e backups continuam existindo. O arquivamento muda a visibilidade. Ele não constitui eliminação, portabilidade ou anonimização.

## 4. O que falta antes de operar com dados reais

| Prioridade | Responsável sugerido | Evidência para liberar |
| --- | --- | --- |
| Imediata | Fundadores | Trocar qualquer credencial exposta ou compartilhada, encerrar sessões antigas, individualizar acesso ao repositório e provedores e revisar quem pode publicar. |
| Antes do piloto | Produto e responsável por privacidade | Inventário por finalidade, necessidade, base legal, controlador, operador, destinatários, prazo e procedimento de descarte. Avaliar dados sensíveis, menores de idade e riscos de campos livres. |
| Antes do piloto | Jurídico e gestão | Contratos com clientes e fornecedores, instruções documentadas, subprocessadores, regiões de hospedagem, eventual transferência internacional e definição do canal de privacidade e do encarregado quando aplicável. |
| Antes do piloto | Engenharia | Verificar e-mail no cadastro, ensaiar a recuperação real, exigir MFA, separar dados de teste e operação, revisar privilégios e completar trilhas de auditoria e testes de isolamento. |
| Antes do piloto | Operação e segurança | Backups protegidos e restauração ensaiada, retenção com exclusão verificável, alertas de falha, resposta a incidentes e revisão periódica de acessos. |
| Antes da coleta | Produto e atendimento | Avisos de privacidade claros para cadastro, prospecção e suporte. Canal testado para confirmação, acesso, correção, portabilidade, exclusão e demais direitos aplicáveis. |

### Atendimento previsto para solicitações de titulares

Receber por canal divulgado, registrar protocolo, verificar identidade de modo proporcional, identificar a empresa controladora e encaminhar ao responsável. Localizar os dados nos ambientes pertinentes, analisar obrigações de conservação e responder por canal seguro no prazo aplicável. Registrar decisão e conclusão com o mínimo de dados. O botão Meu perfil cobre apenas parte das correções cadastrais. O fluxo completo de direitos não foi automatizado.

### Resposta prevista para incidentes

Conter o acesso, invalidar credenciais afetadas, preservar evidências com acesso restrito e identificar dados, pessoas e empresas alcançadas. Se a Lizzo estiver atuando como operadora, informar prontamente o controlador e colaborar na apuração. O controlador deve avaliar o risco e seguir os critérios, prazos e procedimentos da [ANPD para comunicação de incidentes](https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis). Documentar a avaliação, as comunicações cabíveis e as medidas corretivas. Ensaiar esse procedimento antes do piloto.

## 5. Conferência de credenciais antes da publicação

Faça a revisão na raiz do projeto. Mantenha os arquivos locais de ambiente fora do Git e dê a cada colaborador acesso individual. Ao compartilhar um exemplo, use valores fictícios. Overrides locais do Git não acompanham um clone novo.

1. Confira `git status --short`, depois `git diff --cached --name-only` e `git diff --cached --check`. Inspecione o conteúdo em um terminal privado. O [arquivo de exclusões](../.gitignore) não protege um arquivo que já foi rastreado ou adicionado com força.
2. Se precisar salvar um ensaio privado de SQL, use uma pasta protegida fora do projeto. Os sufixos `.local.sql` e `.private.sql` são proteções adicionais. Revise manualmente migrações e pacotes exportados antes de compartilhar.
3. Com o [Gitleaks](https://github.com/gitleaks/gitleaks) instalado, confira os arquivos preparados e o histórico disponível. Envie para revisão apenas o caminho, a regra e a localização. Não compartilhe o relatório bruto.

```bash
gitleaks git --staged --redact=100 --ignore-gitleaks-allow .
gitleaks git --redact=100 --ignore-gitleaks-allow --log-opts="--all --reflog --full-history -m" .
```

A primeira verificação cobre as alterações preparadas. A segunda depende dos commits disponíveis no clone. Confira também arquivos ignorados, imagens, arquivos compactados, artefatos de build e logs dos serviços. O fato de um scanner não emitir alertas não garante ausência de segredos.

**Saídas privadas.** Os comandos `supabase:admin` e `supabase:fundador` geram SQL com dados de cadastro e verificadores de senha. O instalador de senha do servidor altera a credencial e exibe o valor gerado. Evite compartilhar o terminal, o histórico do SQL Editor ou capturas dessas operações. Mantenha a URL do banco, chaves de integração e segredos de assinatura somente no servidor.

**Se houver exposição.** Invalide a credencial no provedor, atualize os ambientes autorizados e confira a integração. Para a senha da aplicação, use o fluxo de recuperação da conta. Revise sessões e registros de acesso. Se um segredo entrou no Git, remover a linha atual é insuficiente. Avalie a limpeza do histórico com a equipe depois de revogar o valor exposto.
