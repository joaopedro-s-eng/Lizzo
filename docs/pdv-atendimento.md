# PDV e atendimento

## Configuração por empresa

Selecione a empresa e abra **Configurações**. As alterações passam a valer ao salvar. Cada empresa guarda seus próprios módulos, funções, limites de suporte e identidade visual. A configuração inicial mantém as funções disponíveis conforme os módulos ativos.

| Área | Controles e limites |
| --- | --- |
| Início | Logo ou foto, painel de atalhos, saldo de caixa e gráficos conforme as permissões. O logo também aparece no menu. |
| Vendas | Venda de produtos ou itens avulsos, pagamento, baixa e estorno. O estorno pode ser desligado separadamente. |
| Estoque | Produtos, grade, [recebimento](entrada-estoque.md), [etiquetas](etiquetas.md), ajustes, leitor e catálogo. Cada função pode ser desativada. Criar variações depende de Estoque. O leitor integrado usa Estoque e Vendas. |
| Financeiro | Receitas e despesas, contas pendentes, caixa, sangria e suprimento. Feche o turno antes de desativar o caixa ou o Financeiro. |
| Clientes e fornecedores | Módulos independentes para vínculos e históricos. |
| Logística, cozinha e agenda | Controle independente de entregas, preparo e atendimentos. |
| Equipe, comissões e validades | Comissões dependem de Equipe e Vendas. Validades dependem de Estoque. |
| Relatórios | Relatório geral e relatórios específicos por módulo. A função de exportação controla os botões de CSV. Quem pode consultar dados ainda pode copiá-los. |
| Personalizados | Cadastros com campos definidos pela empresa. Desativar preserva os dados. |
| Assistente | O módulo existe, mas as consultas externas estão indisponíveis nesta versão. |
| Acessos | O titular convida colaboradores, limita módulos e revoga convites. Reativar um módulo removido não restaura permissões de equipe já retiradas. |
| Suporte técnico | O titular autoriza por até 24 horas em Acessos e pode revogar antes. Somente ele altera os limites do suporte. |
| Atendimento | Canal do titular com a administração. Conversar não autoriza o suporte a operar a empresa. |

Em **Limites do suporte**, o titular pode impedir alterações de configuração, envio de imagens, estornos, movimentações de caixa, edição de cadastros personalizados e gravações nos módulos operacionais. Durante a autorização, o suporte consegue ler os módulos ativos. Para permitir somente consulta, desligue todos os controles antes de autorizar. A API verifica também os módulos afetados indiretamente. Por exemplo, uma venda que altera estoque e financeiro exige autorização para os dois. Para impedir que o suporte reative funções desativadas, bloqueie também as alterações de configuração.

## Entrada e grade

1. Cadastre um produto. Em **Estoque → Grade**, informe duas listas separadas por vírgulas, por exemplo Azul, Preto e P, M. É possível usar apenas uma lista.
2. As combinações começam com saldo zero e copiam preço e custo. Cada variação pode receber preço, SKU e GTIN próprios. O saldo geral representa unidades sem variação. A grade soma o geral e as variações ativas. Uma venda baixa apenas o item selecionado.
3. Em **Dar entrada**, escolha produto, quantidade e custo opcional ou selecione o XML de uma NF-e. A importação lê até 100 itens, 3 MB e uma nota por arquivo. Procura o GTIN comercial e usa o código do fornecedor como SKU quando não há GTIN válido. Vincule itens sem correspondência e confira as unidades. Se necessário, converta as quantidades e os custos manualmente.
4. Confira a entrada antes de confirmar. A chave da nota ou identificação manual é única na empresa. Em pedidos manuais inclua fornecedor e número. O custo informado substitui o atual. Não há lançamento automático de dívida, validação fiscal ou leitura de imagem/PDF.
5. Consulte **Histórico**. As datas e horas de registro são exibidas no horário de Brasília. O vencimento e o horário de uma agenda são campos separados.

## Conferência do caixa

Cada caixa pode manter um turno aberto. Use **Novo caixa** para cadastrar outros e escolher os responsáveis. Abra com o fundo inicial. Em **Suprimento**, escolha o caixa de destino. Em **Sangria**, escolha o de origem. Confira o responsável e o saldo, preencha o valor e o motivo e confirme. Informe a contagem física ao fechar. O sistema calcula a diferença entre o valor contado e o esperado de cada caixa.

Com vários caixas e controle de caixa ativo, selecione um caixa aberto antes de vender. Pagamentos, baixas e estornos em dinheiro afetam o caixa escolhido. Pix, cartões e contas financeiras avulsas ficam fora da contagem. Um estorno não processa a devolução bancária. Consulte o [guia de perfis e caixas](perfis-caixas.md) para configurar permissões, consultar a autoria, conferir o comportamento do caixa principal e personalizar os layouts.

Em **Relatórios**, selecione o período, relatório e detalhamento antes de exportar. Vendas, movimentações de caixa e fechamentos também permitem filtrar o CSV por caixa. O inventário é uma posição atual. Os gráficos permanecem gerais. O CSV geral mistura vendas, lançamentos financeiros e movimentos vinculados. Para calcular faturamento use Vendas e exclua cancelamentos.

## Atendimento

Veja o [guia da central de atendimento](central-atendimento.md) para consultar o fluxo de conversa, as permissões e a configuração do canal externo.

Em **Conversas**, pesquise por empresa ou contato. **Pendentes** mostra empresas cuja última mensagem veio do cliente. **Novas** lista empresas sem histórico. A lupa no cabeçalho procura texto ou autor nas mensagens carregadas. A aba **Contatos** permite ao administrador cadastrar os contatos do cliente e do suporte por empresa. No **Chat do sistema**, use o clipe para anexar uma foto, o microfone para gravar áudio ou o monitor para gravar a tela sem som. Enter envia e Shift + Enter inicia uma nova linha.

Na Visão geral, use **Iniciar atendimento** ou abra **Atendimento** no menu principal. No painel da plataforma, o administrador também pode clicar na empresa da lista e depois em **Iniciar atendimento**, mesmo sem autorização para operar a loja. Em um modelo interno o administrador pode abrir a central e selecionar uma empresa assinante. A conversa vai para a empresa selecionada. O modelo de demonstração não recebe mensagens.

No sino, abrir um aviso marca somente aquele item. **Marcar todas como lidas** remove o indicador sem apagar os avisos. A leitura é salva por conta e empresa no navegador, sem sincronização entre dispositivos.

O cliente titular abre **Atendimento** e envia uma descrição, foto ou ambas. JPG, PNG e WebP de até 4 MB. Evite senhas e dados sensíveis. O painel administrativo mostra as empresas com atividade recente primeiro e indica quem respondeu por último. A conversa exibe as últimas 100 mensagens, com atualização periódica, identidade autenticada e data. Os anexos ficam separados do catálogo. O administrador pode cadastrar o WhatsApp de suporte de cada empresa com DDI e DDD ou salvar em branco para remover o botão. O link abre o WhatsApp e não sincroniza conversas.

## Aparência e alertas

O botão de tema na barra superior permite escolher **Claro** ou **Escuro**. O tema atual aparece marcado. Enter abre o menu, as setas percorrem as opções e Esc fecha. A escolha vale para o navegador.

Na lista de estoque, a coluna **Ações** separa Grade, Entrada e Detalhes. Em telas menores, use o ícone de quatro quadrados para as combinações e o sinal de adição para receber mercadorias.

## Testes

Execute npm run typecheck, npm run build e npm run test:hml na pasta do projeto. A homologação automatizada usa uma base descartável. O comando npm run homologar inicia a base local padrão, que é separada de cópias de teste.
