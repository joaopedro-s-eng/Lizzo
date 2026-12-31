# Lizzo · PDV essencial, arquivos e relatórios

> Registro anterior à integração. Consulte a [revisão atual](revisao-integrada.md) para verificar o que já foi entregue, inclusive etiquetas, caixa e recebimentos parciais.

**Proposta para aprovação.** Este documento delimita o que aproveitar do pedido de PDV completo. O [modelo de equipe e permissões](arquitetura.md) é pré-requisito para atribuir operações ao funcionário correto. A [comparação de integrações](integracoes.md) trata do que depende de serviços externos.

## 1. O mínimo para um caixa confiável

| Área | Já verificado no código | Próxima entrega proposta | Pode esperar |
| --- | --- | --- | --- |
| Frente de caixa | Carrinho, busca por nome ou código, itens livres, quantidades, cliente, vendedor, preço recalculado para produto cadastrado e um meio de pagamento | Identificar operador pela sessão, controlar turno, troco, desconto com autorização, comprovante interno e reimpressão. Leitor que digita o código pode ser testado com campo de busca e validação do identificador. | Vendas suspensas, balanças, gavetas, impressoras especiais, vales e terminais integrados. |
| Produtos e estoque | SKU, custo, preço, quantidade, histórico de movimentos, baixa na venda de produto, devolução no estorno, alertas, campos de lote e validade quando disponíveis | SKU único da empresa no banco, código de barras como texto, ajustes com motivo, custo da venda preservado no item e importação validada. | Kits, composições, múltiplos lotes por produto, giro avançado e transferências entre filiais. |
| Clientes e fornecedores | Cadastros separados, relações com outros registros e contas financeiras | Distinguir consumidor e conta de login. Exigir cliente na venda a prazo e limitar a consulta de dados pessoais. Vincular recebimento de mercadorias ao movimento de entrada. | Fidelidade, cupons, histórico de cotações, compras completas e cadastro pessoal extenso. |
| Financeiro e fiado | Venda paga ou pendente, vencimento, conta vinculada quando Financeiro está ativo e baixa integral. O resumo separa entradas e saídas pagas das pendentes. | Prazos simples, pagamentos mistos e parciais, saldo por venda, recibo e estorno rastreável. | Renegociação, parcelamento complexo, limites comerciais, faixas de atraso e automatização de cobranças. |
| Caixa e relatórios | Resumo financeiro por período, indicadores e exportação CSV | Abrir e fechar turno por operador, registrar suprimentos e retiradas com motivo, conferir dinheiro físico, totais por modalidade e divergências. | DRE avançada, centros de custo, consolidação de filiais e conciliação automática. |
| Segurança e integrações | Sessão, vínculo por módulo, revisão por empresa e identificador de requisição | Ações por perfil, auditoria completa, recuperação testada, armazenamento privado e validação em duas empresas. | IA, conexão com Drive e outros complementos opcionais. Tratar a obrigação fiscal de cada piloto antes de operar de verdade. |

A [tela de registros](../apps/web/src/features/records/records.tsx), as [regras de venda e baixa](../packages/domain/src/operations/transact.ts) e o [cálculo financeiro](../packages/contracts/src/companies/config.ts) mostram a diferença entre os fluxos existentes e os propostos. Hoje a baixa troca o status da venda e do financeiro quando vinculado. O estorno altera estados e recompõe estoque. Não existem recebimentos parciais independentes nem um diário completo de turnos. Selecionar Pix ou cartão registra a modalidade, sem confirmação bancária.

## 2. Relações e movimentos

**Primeiro, preservar o que funciona.** Os registros flexíveis em `entries` atendem cadastros configuráveis. Para saldos, chaves estrangeiras e pagamento concorrente, migrar progressivamente as vendas e os movimentos para registros relacionais com empresa obrigatória. Não ativar duas escritas independentes para a mesma venda.

| Entidade proposta | Relação e responsabilidade |
| --- | --- |
| Venda e itens | Empresa, operador autenticado, vendedor opcional, cliente, data, total e estado. Itens preservam produto, unidade, quantidade, preço, custo e desconto no instante da venda. |
| Título a receber | Uma venda pode ter uma ou mais parcelas. No primeiro recorte, apenas um título para o saldo com vencimento. O fiado é o saldo a receber da venda. Não criar outra dívida financeira espelhada. |
| Recebimento e alocação | Cada recebimento tem data efetiva, modalidade, operador e chave de idempotência. A alocação liga valor e título. Permite quitar partes de várias vendas sem repetir o pagamento. |
| Turno e movimento de caixa | Empresa, terminal, operador, abertura e fechamento. Apenas meios que movimentam o dinheiro físico afetam a gaveta. Lançar divergência e justificativa sem sobrescrever a contagem. |
| Movimentos de estoque e financeiro | Origem, item ou título, empresa, tipo, quantia e referência do movimento compensado. Confirmados ficam preservados. Uma devolução ou um estorno cria evento vinculado. |
| Filial, quando houver demanda | Uma empresa pode possuir várias filiais. Cada turno, estoque e documento deve indicar o estabelecimento correto. Transferência exige saída e entrada correlacionadas. Consolidação só por autorização de todas as unidades envolvidas. |

### Exemplo de venda de R$ 100

| Evento | Faturamento acumulado | Efetivamente recebido | A receber | Variação na gaveta |
| --- | ---: | ---: | ---: | ---: |
| Venda com R$ 30 em dinheiro e R$ 70 a prazo | R$ 100 | R$ 30 | R$ 70 | +R$ 30 |
| Pagamento posterior de R$ 20 via Pix confirmado | R$ 100 | R$ 50 | R$ 50 | R$ 0 |
| Quitação de R$ 50 em dinheiro | R$ 100 | R$ 100 | R$ 0 | +R$ 50 |

O estoque baixa uma vez. O fechamento de cada dia usa a data dos recebimentos e o turno correspondente. O faturamento usa a data da venda. O valor esperado na gaveta é a abertura mais recebimentos em espécie e suprimentos, menos troco ainda não descontado, retiradas e devoluções em espécie. Se o recebimento já foi gravado líquido de troco, não o subtrair de novo. Pix e cartão aparecem em totais separados. Recebíveis de cartão e crédito efetivo em banco devem ter datas distintas na futura conciliação.

**Várias dívidas.** Para vendas em aberto de R$ 50, R$ 80 e R$ 70, um pagamento de R$ 100 aplicado nessa ordem quita a primeira e abate R$ 50 da segunda. Restam R$ 0, R$ 30 e R$ 70. Registrar um recebimento e duas alocações. A soma alocada deve fechar em R$ 100. A escolha entre ordem por vencimento e seleção manual deve aparecer na confirmação. Impedir alocação entre empresas ou clientes diferentes e pagamento acima do saldo sem política explícita.

### Invariantes de operação

1. Usar centavos inteiros, precisão definida para quantidades, fuso da loja e regra de arredondamento documentada. Calcular o total, disponibilidade e autorização no servidor. Item livre exige direito próprio. Desconto e preço especial ficam registrados.
2. Validar o turno e bloquear os produtos e títulos afetados em ordem estável. Gravar venda, itens, estoque, recebimentos, saldo, efeitos de caixa e auditoria na mesma transação. Na modalidade a prazo, exigir cliente, vencimento e Financeiro disponível. Uma loja com apenas Vendas pode continuar com o fluxo simples permitido.
3. Repetir a mesma operação com a mesma chave e o mesmo conteúdo devolve o resultado já gravado. Outra carga com a mesma chave gera conflito. Não confundir nova tentativa de rede com nova venda. Registrar eventos bancários externos uma única vez e conferir valor, empresa, origem e estado.
4. Cancelar exige permissão e motivo. Preservar original e compensações, cancelar o saldo ainda aberto, tratar o que já foi recebido com devolução ou crédito autorizado e repor somente a quantidade realmente devolvida. Estorno após fechamento pertence ao novo turno. Cancelamento fiscal segue processo próprio. Conciliar pendências com o provedor.
5. A compra de mercadoria só aumenta estoque após confirmação do recebimento. O pagamento a fornecedor dá baixa na obrigação e gera saída uma vez. Desativar módulo não pode ocultar dívida aberta, impedir sua quitação segura nem destruir histórico.
6. Relatórios básicos devem conferir vendas líquidas, quantidade, ticket médio, entradas, saídas, saldo pendente e vencido, estoque baixo, cancelamentos e totais por operador e modalidade. Calcular margem apenas com custo histórico confiável. Exibir o critério de período em cada indicador.

**Testes mínimos.** Duas vendas pelo último item, duas baixas do mesmo saldo, repetição após timeout, falha entre estoque e financeiro, desconto indevido, operador bloqueado, pagamento em outro turno, pagamento parcial seguido de estorno, divergência de caixa, alteração de produto após venda e soma de vendas versus recebimentos. Comparar saldos por empresa antes e depois de migrar. Não inventar datas de quitação ou parcelas antigas quando os registros legados não as comprovarem.

## 3. Um serviço de arquivos para todos os módulos

Hoje [Registros](../apps/web/src/features/records/records.tsx) e [Relatórios](../apps/web/src/features/reports/dashboard.tsx) reutilizam uma função de CSV no navegador com colunas genéricas. [Homologação](../apps/web/src/features/acceptance/acceptance.tsx) baixa evidências em JSON. O arquivo atual não contém todos os campos específicos de cada módulo. Não há importador geral, XLSX, PDF formatado ou disparo automático de relatórios. A [recuperação de senha](recuperacao.md) é um envio separado.

**Modelo proposto.** Cada módulo registra um esquema de arquivo versionado com nomes de campos, formatos, campos obrigatórios, chave de duplicidade, permissões de coluna e validações. O serviço comum executa autorização, leitura em lotes, criação da prévia, validação, geração, armazenamento, entrega e auditoria. As regras finais de gravação são as mesmas do cadastro manual.

| Conjunto | Chave e campos | Regra essencial |
| --- | --- | --- |
| Produtos | SKU obrigatório no arquivo, nome, unidade, preço, categoria, custo opcional e mínimo | Confirmar criar ou atualizar. SKU e código de barras são texto para preservar zeros. Custo requer permissão separada. |
| Movimentos de estoque | ID externo, SKU, data, tipo, quantidade e motivo | Importar movimentos sem sobrescrever saldo. Inventário absoluto exige prévia de diferenças, versão de referência e aprovação. |
| Vendas e financeiro | ID externo, período, estado, valor, modalidade, pagamento e origem | Começar pela exportação. Só importar histórico financeiro depois de validar reconciliação e duplicidade. |
| Clientes e fornecedores | Código externo, nome e contatos necessários | Não unir pessoas pelo nome. Omitir contatos, documentos e notas livres por padrão. |
| Módulos personalizados | Identificador técnico e versão dos campos habilitados | Revalidar o esquema ao executar. Coluna desconhecida precisa de mapeamento ou rejeição explícita. |

**Exemplo solicitado.** Em Estoque, o dono seleciona Produtos, filtra itens abaixo do mínimo, marca SKU, nome, saldo e mínimo, escolhe XLSX para trabalhar ou PDF para compartilhar e indica um destinatário autorizado. O servidor reaplica o filtro e as permissões. Antes de enviar, mostra quantidade de linhas, campos e destino. O e-mail contém preferencialmente um link com prazo curto, autenticação e nova verificação de acesso. Uma planilha anexada não pode ser recolhida após o envio.

### Entrada de arquivos

1. Validar tipo real, extensão, cabeçalho, codificação e tamanho descompactado. Aceitar inicialmente CSV UTF-8 e XLSX sem macros. Rejeitar arquivos com macros, fórmulas em campos de dados, vínculos externos, compactação abusiva ou planilhas inesperadas. PDF fica para apresentação.
2. Como limites iniciais de piloto, propor 5 MB, 10 mil linhas e 50 colunas, ajustáveis após medir tempo e memória. Usar envio direto a armazenamento privado para evitar depender do limite do corpo de uma função. Limitar também número de abas, expansão e tempo de processamento. Ver [orientações de upload da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
3. Detectar separador, datas, números no formato brasileiro, unidade, referências da mesma empresa e duplicidades no arquivo e no banco. Ignorar qualquer empresa ou autor informado na planilha e obter ambos pela sessão. Mostrar resumo de inserções, atualizações e rejeições com linha, coluna, causa e correção.
4. Registrar `file_jobs` com empresa, solicitante, versão, tipo, filtros, resumo do arquivo, progresso, estado e vencimento. Guardar linhas temporárias quando necessário. Confirmar somente sobre a prévia aprovada. Se o estoque mudar, pedir nova validação. Usar ID do lote e chave por linha para retomar sem duplicar.
5. Para lotes pequenos, confirmar tudo ou nada. Para lotes grandes, processar blocos com pontos de retomada e resultados explícitos. Não marcar como concluído um lote parcialmente aplicado. Corrigir movimentos já confirmados com operações compensatórias.

### Saída, entrega e retenção

- **CSV** para intercâmbio simples e volume. Escapar delimitadores, aspas e quebras, tratar texto com espaços, tabulações ou caracteres que possam iniciar fórmulas. **XLSX** para filtros, tipos e edição, com identificadores tratados como texto. Ver [injeção de fórmulas em CSV](https://owasp.org/www-community/attacks/CSV_Injection).
- **PDF** para leitura, com empresa, período, filtros, geração, paginação, subtotais e totais. Comprovante interno não substitui documento fiscal autorizado.
- Separar as permissões de ver, importar, exportar, compartilhar e agendar. Um relatório agendado precisa de fuso, frequência, destinatários confirmados e responsável ativo. Revalidar direitos ao gerar, ao enviar e ao baixar. Cancelar agendamentos após revogação. Proibir destinatários externos por padrão ou exigir política e confirmação do dono.
- Usar arquivos privados separados por empresa, nomes aleatórios, prazo de descarte e registro de geração, envio, falha e download. Uma URL assinada é uma credencial enquanto válida. Se for preciso revogar imediatamente, passar pelo backend autenticado. Grandes volumes pedem paginação por chave, leitura por fluxo, fila persistente, retentativas limitadas e arquivos temporários com limpeza.

### Bibliotecas candidatas

| Camada | TypeScript, aproveitando o Lizzo | Java e Spring, se houver um serviço próprio |
| --- | --- | --- |
| CSV | [CSV Parse](https://csv.js.org/parse/) e serialização do mesmo projeto | [Apache Commons CSV](https://commons.apache.org/proper/commons-csv/) |
| XLSX | [ExcelJS](https://github.com/exceljs/exceljs), validando memória e compatibilidade na execução Node | [Apache POI](https://poi.apache.org/components/spreadsheet/how-to.html) com leitura por eventos e SXSSF para escrita de grandes volumes |
| PDF | [PDFKit](https://pdfkit.org/) para documentos gerados no servidor | [Apache PDFBox](https://pdfbox.apache.org/) com modelos próprios para paginação e tabelas |
| Lotes e e-mail | Processador Node com fila persistente e provedor transacional. Ver [limites das funções da Netlify](https://docs.netlify.com/build/functions/overview/). | [Spring Batch](https://docs.spring.io/spring-batch/reference/step/chunk-oriented-processing.html) e [JavaMailSender](https://docs.spring.io/spring-framework/reference/integration/email.html) ou API HTTP do provedor |

Não instalar todas de uma vez. Primeiro validar um arquivo de produtos e um relatório com os volumes do piloto, acentos, zeros à esquerda, valores em reais, dados faltantes e campos restritos. Medir uso de memória e custo por execução. Bibliotecas Node com dependência de arquivos locais ou fluxos precisam de validação separada no Worker.
