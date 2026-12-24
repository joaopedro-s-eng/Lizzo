# Lizzo · Integrações e custo por cliente

**Análise de alternativas em 22 de dezembro de 2026.** Valores públicos de referência, sujeitos a mudança, impostos, limites e condições comerciais. São estimativas de produto. Nenhum serviço foi contratado, nenhuma nota foi transmitida e nenhuma conta Google foi vinculada nesta revisão.

## 1. Qual documento fiscal faz sentido

Primeiro levantar a operação de um cliente piloto com o responsável contábil. Identificar estabelecimento emitente, UF, município, regime tributário, inscrições, classificação de produtos e serviços, tipo de destinatário, locais de entrega, volume e necessidade de contingência. Uma pizzaria, por exemplo, pode ter vendas com tratamentos distintos. A categoria escolhida no Lizzo não determina sozinha o documento.

| Documento | Uso a investigar | Requisitos e fonte |
| --- | --- | --- |
| NF-e, modelo 55 | Operações com mercadorias, inclusive cenários entre empresas | Confirmar habilitação estadual, inscrição, certificado aceito, série, numeração e regras fiscais. O [Portal da NF-e](https://www.nfe.fazenda.gov.br/portal/webServices.aspx?AspxAutoDetectCookieSupport=1) lista autorizadores, consulta de protocolo e eventos. A [SEFAZ do Tocantins](https://www.to.gov.br/sefaz/nfc-e/2jj2gm7nnuog) exemplifica diferenças entre os modelos 55 e 65. |
| NFC-e, modelo 65 | Venda de varejo ao consumidor final nos cenários permitidos | Verificar credenciamento na UF, certificado ICP-Brasil e regras de QR Code, CSC e contingência aplicáveis ao leiaute e ao ambiente. A [SEFAZ de Pernambuco](https://www.sefaz.pe.gov.br/Servicos/Nota-Fiscal-de-Consumidor-Eletronica/Paginas/requisitos.aspx) e a [Receita do Paraná](https://sped.fazenda.pr.gov.br/NFCe/Pagina/Credenciamento-de-emissores) mostram por que a configuração precisa considerar a UF. |
| NFS-e | Serviços, como os de uma barbearia, conforme enquadramento | Conferir inscrição municipal, código do serviço, parâmetros do município, perfil do prestador e se a emissão ocorre pelo sistema municipal ou nacional. No fluxo nacional, validar a DPS e os requisitos do certificado na [documentação do contribuinte](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/documentacao-atual). Há [APIs por ambiente](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/apis-prod-restrita-e-producao) e [produção restrita](https://www.gov.br/nfse/pt-br/biblioteca/documentacao-tecnica/producao-restrita). |

**Consulta e validação.** Em uma emissão do cliente, conferir a estrutura do XML, assinatura aplicável, ambiente, CNPJ emitente, valor, chave, protocolo, situação atual e eventos de cancelamento. A [consulta de autenticidade](https://atendimento.receita.rs.gov.br/como-posso-verificar-a-autenticidade-da-nota-fiscal-eletronica) ajuda na conferência manual. Para importar notas de entrada, estudar o serviço de [distribuição de documentos fiscais eletrônicos](https://www.nfe.fazenda.gov.br/portal/exibirArquivo.aspx?AspxAutoDetectCookieSupport=1&conteudo=0rPhVp1wRqc%3D), respeitando os participantes autorizados, a sequência de consultas e as regras de manifestação. Não há acesso irrestrito aos documentos de outras empresas. Conferir a nota não confirma o recebimento físico da mercadoria.

## 2. Integração direta ou fornecedor

| Caminho | Vantagens | Riscos e custos a considerar |
| --- | --- | --- |
| Direto com autorizadores e municípios | Mais controle de dados e integrações. Pode reduzir o custo variável em escala. | Implementar e sustentar XML, assinatura, certificado de cliente, serviços oficiais, versões, eventos, rejeições, indisponibilidade e contingência. Inclui desenvolvimento, plantão, infraestrutura e atualizações tributárias. Não há um preço nacional único por essa operação. |
| [Focus NFe](https://doc.focusnfe.com.br/reference/introducao) | API HTTP, referência por emissão e planos de vários CNPJs. A [tabela de preços](https://focusnfe.com.br/precos/) informa uso de certificado A1 na API. | Validar cobertura municipal, custo dos excedentes, documentos recebidos, política comercial de revenda, exportação dos XMLs e suporte aos cenários de contingência. |
| [Webmania](https://webmania.com.br/nota-fiscal-eletronica/) | Painel e API REST, modalidade multiempresa e configurações fiscais. | A oferta pública de 500 emissões é para um CNPJ, com certificado A1. Conferir contrato anual, franquia e enquadramento de uma plataforma que atende terceiros. |

**Recomendação.** Começar com um intermediário, uma empresa fictícia de homologação e um tipo de documento. Para varejo, avaliar NFC-e na UF piloto. Para serviços, verificar primeiro a disponibilidade de NFS-e no município. Validar com o fornecedor emissão, consulta, rejeição, timeout após autorização, cancelamento, retorno duplicado, recuperação de XML e portabilidade antes de contratar. A empresa continua responsável pelos dados fiscais informados.

### O que cabe em R$ 140 mensais

| Referência pública | Franquia anunciada | Efeito ilustrativo na mensalidade |
| --- | --- | --- |
| [Focus Retail](https://focusnfe.com.br/precos/) por R$ 62,90 ao mês | 1 CNPJ ou CPF, 500 NFC-e e 100 NF-e | Sobram R$ 77,10 antes de qualquer outro custo. O pacote não oferece a mesma franquia para serviços. |
| [Focus Start](https://focusnfe.com.br/precos/) por R$ 119,90 ao mês | 3 CNPJs ou CPFs, 100 documentos por cadastro. Adicional de R$ 39,90 por cadastro e R$ 0,11 por documento excedente | Com três clientes na franquia, cerca de R$ 39,97 por cliente. Com um único cliente, o pacote inteiro custa R$ 119,90. |
| [Focus Growth](https://focusnfe.com.br/precos/) por R$ 572 ao mês | CNPJs ilimitados e 4.000 documentos, depois R$ 0,125 por unidade | Com dez empresas e volume total dentro do pacote, R$ 57,20 por empresa. Confirmar quais documentos emitidos e recebidos entram na contagem. |
| [Webmania Emissor Fiscal](https://webmania.com.br/nota-fiscal-eletronica/) por R$ 249,90 mensais no plano anual anunciado | 1 CNPJ e 500 emissões. Excedente de R$ 0,99 por documento. Oferta para múltiplos CNPJs a partir de R$ 599,90 mensais | O pacote individual supera R$ 140. Para a modalidade compartilhada, obter proposta por volume e CNPJ. |

Os planos não são equivalentes. Por exemplo, 100 vendas por dia em 26 dias gerariam 2.600 NFC-e se todas exigissem uma emissão. Pela tarifa anunciada de R$ 0,055 por NFC-e adicional no [Retail](https://focusnfe.com.br/precos/), o cálculo seria R$ 62,90 + 2.100 × R$ 0,055 = **R$ 178,40**. O fiscal sozinho já ultrapassaria o preço do plano. Recomendo vender a gestão básica separadamente e definir uma franquia fiscal por volume, com excedente explícito e limite de uso da IA.

### Como manter os dados separados

- Uma configuração por **empresa, estabelecimento e ambiente** guarda CNPJ, inscrições, regime, série, parâmetros de tributação, provedor e referências aos segredos. Chave de API, CSC, certificado e senha ficam em cofre com criptografia e rotação por cliente. Não colocar o material em `companies.config`, código cliente, repositório ou logs. Controlar validade, substituição e revogação.
- Um adaptador trata emitir, consultar, cancelar, obter XML e representação impressa. Guardar documento e eventos com empresa, estabelecimento, venda, número, série, referência única, chave, protocolo, estado, horários e retorno necessário. Proteger arquivos por empresa e definir retenção com assessoria contábil.
- Gravar a intenção de emissão junto da operação interna em uma tabela de saída transacional. Um processo autorizado envia a solicitação com referência estável. Controlar pendente, em processamento, autorizado, rejeitado, cancelamento pendente e cancelado. Após resposta incerta, consultar antes de reenviar. Não emitir duas notas para a mesma operação. Conferir a origem e deduplicar notificações. Quando não houver autenticação suficiente no retorno, confirmar o estado na API oficial do fornecedor.
- A fila não autoriza liberar mercadoria sem documento nas situações em que a autorização prévia é exigida. Aplicar somente a contingência prevista para aquele documento e UF. Cancelar uma venda, devolver dinheiro e cancelar uma nota são três processos que precisam de conciliação.
- **Pagamentos** seguem a mesma separação. A assinatura do Lizzo é uma cobrança da plataforma. Uma venda de loja pertence ao estabelecimento. Para Pix ou adquirente, isolar credenciais, consultar o estado pelo provedor, comparar empresa, valor e referência, registrar tarifa, horário e estorno. Não tratar uma tela de sucesso ou um comprovante enviado como liquidação definitiva.

## 3. Google sem ampliar permissões por engano

| Integração | Benefício e autorização | Prioridade |
| --- | --- | --- |
| [Google via Supabase Auth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) | [Login opcional implementado](google.md) no código local com PKCE, consulta da identidade Google e sessão própria do Lizzo. | Validar no ambiente configurado. Contas existentes exigem vínculo explícito com senha. O e-mail não concede posição de fundador ou acesso a uma empresa. |
| [Google Sheets](https://developers.google.com/workspace/sheets/api/limits) | Ler uma planilha selecionada ou criar uma com produtos e movimentos. Reutilizar as mesmas validações, permissões e prévias de arquivos. | Depois do fluxo CSV e XLSX. A documentação indica uso da API sem custo adicional dentro das cotas. Aplicar lotes e recuo progressivo em caso de limite. |
| [Google Drive](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) | Gravar um relatório na conta escolhida ou abrir um arquivo selecionado com o escopo reduzido `drive.file`. | Opcional. Verificar permissões herdadas da pasta. O bloqueio de um funcionário no Lizzo não recolhe uma cópia que foi para o Drive. |
| [Gmail](https://developers.google.com/workspace/gmail/api/auth/scopes) | Enviar pela caixa Google do cliente com consentimento e `gmail.send`, escopo sensível. | Usar quando o envio precisar sair da própria caixa. Para automações comuns, priorizar remetente transacional do sistema. Não solicitar leitura da caixa postal. |

**O Google verifica qualquer endereço?** Não. O login atesta uma identidade Google presente no fluxo. Para Gmail e contas Workspace que satisfazem os critérios documentados, o Google pode atestar o endereço. Um e-mail externo usado para criar uma conta Google pode ter mudado de dono mesmo com `email_verified` verdadeiro. Nesse caso verificar a caixa por link próprio. Não existe autorização de empresa implícita no domínio. Ver [validação oficial do token](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).

Separar a identidade de login das conexões de trabalho. Hoje há um vínculo Google único em `accounts.google_identity`. Se novos provedores forem necessários, uma tabela `external_identities` pode associar cada par de emissor e identificador a uma conta. Em `integration_connections` registrar empresa, usuário que conectou, finalidade, escopos concedidos, referência segura ao token e estado. Pedir acesso adicional apenas ao usar a integração. No [OAuth de servidor](https://developers.google.com/identity/protocols/oauth2/web-server), conferir `state`, URI registrada, retorno e vínculo da sessão. Solicitar acesso offline só para tarefas autorizadas. Revogar ou reconfirmar ao desligar o responsável.

Rever as [cotas de Drive](https://developers.google.com/workspace/drive/api/guides/limits) e [Gmail](https://developers.google.com/workspace/gmail/api/reference/quota), limites de envio da conta e exigência de verificação do aplicativo antes da abertura pública. Há modalidade padrão sujeita a limites. Escala, contas Workspace, espaço de armazenamento e revisão de escopos podem gerar custos. Login não libera Drive, Sheets ou Gmail.

## 4. IA opcional, com resultados verificáveis

Começar por perguntas de leitura, por exemplo **“Quais produtos estão abaixo do mínimo e quanto vendemos deles nos últimos 30 dias?”** O Lizzo filtra a empresa, verifica módulos e ações, consulta estoque e vendas e calcula quantidades. O modelo recebe só as linhas e totais permitidos para produzir um resumo com período, critérios e referências. O mesmo relatório deve poder ser conferido sem IA.

1. **Maior valor inicial** — resumir fechamento, comparar períodos, explicar divergências já detectadas por regras e sugerir reposição com base em saldo, mínimo, vendas e prazo. Se faltarem dados, apontar a lacuna.
2. **Planilhas e documentos** — sugerir mapeamento de colunas, destacar anomalias e rascunhar relatórios. Tratar células e arquivos como dados não confiáveis. Confirmar a prévia. A IA não aprova importações, não define tributos, não escreve no caixa e não toma decisões de crédito.
3. **Integração** — usar a [documentação oficial da OpenAI sobre chamadas de funções](https://developers.openai.com/api/docs/guides/function-calling) para permitir consultas pré-definidas com parâmetros validados no servidor. Sem SQL livre ou escolha de empresa pelo modelo. Impedir acesso a segredos, documentos pessoais e dados detalhados que o usuário não teria na interface.
4. **Privacidade e orçamento** — ativação por empresa, teto de uso, agregação, retenção definida, isolamento de cache e histórico, medição de custo e botão para desligar. Usar `store: false` quando adequado. Conferir os [controles de dados da OpenAI](https://developers.openai.com/api/docs/guides/your-data), pois podem existir registros de monitoramento de abuso mesmo sem salvar respostas.

**Como estimar.** Multiplicar os milhões de tokens de entrada e saída pelas tarifas do modelo escolhido. Como exemplo de cálculo, tomando a linha padrão de contexto curto de `gpt-6.1-terra` na [tabela da API](https://developers.openai.com/api/docs/pricing), US$ 1 por milhão na entrada e US$ 5 na saída, mil resumos com 2 mil tokens de entrada e 500 de saída cada custariam cerca de US$ 4,50. É um exemplo de consumo, sem incluir ferramentas, repetições, armazenamento, conversão cambial ou impostos. Validar disponibilidade e qualidade com dados sintéticos antes de escolher o modelo.

## 5. Custos operacionais e escolha do piloto

| Item | Referência pública | O que medir |
| --- | --- | --- |
| [Supabase](https://supabase.com/pricing) | Há nível gratuito e plano Pro a partir de US$ 25 mensais. | Projetos separados, processamento, conexões, armazenamento, tráfego e restauração necessária. |
| [Netlify](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) | Na modalidade por créditos, o Free inclui 300 créditos mensais com limite rígido. | Conferir a modalidade da conta existente, compilações, funções, tráfego, filas e execução de relatórios. |
| [Resend](https://resend.com/pricing) | A oferta transacional gratuita mostra 3.000 e-mails mensais e 100 por dia. | Domínio próprio, devoluções, envio a vários destinatários e margem reservada para mensagens de segurança. |
| Operação | Depende de cliente e volume. | Suporte, manutenção, certificado por emitente, contador, monitoramento, armazenamento privado, cópias de segurança, contingência, taxas de pagamento e impostos. |

A primeira simulação comercial deve considerar três volumes de documentos por mês e o custo real de operar uma empresa com seis contas ativas. Medir o custo compartilhado dividido pelas empresas pagantes e somar os custos variáveis por cliente. Contratar infraestrutura ou fornecedor só após validar limites, suporte, portabilidade e necessidades do piloto.
