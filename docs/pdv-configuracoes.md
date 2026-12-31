# Lizzo · cadastro da empresa, PDV e integrações

## Comece pela empresa

Em **Assinar → Configure sua empresa**, informe o nome e escolha o **Ramo de atividade**. O formulário mostra os módulos iniciais. A API atribui essa seleção na criação. O titular tem acesso às configurações e pode ajustar os módulos depois em **Configurações → Módulos**. A seleção inicial não altera uma empresa já cadastrada e não concede acesso automático aos funcionários.

| Ramo | Módulos iniciais |
| --- | --- |
| Comércio | Vendas, financeiro, estoque, clientes, fornecedores, equipe e relatórios |
| Loja | Comércio com entregas |
| Supermercado | Loja com controle de validades |
| Padaria | Comércio com validades |
| Restaurante e pizzaria | Comércio com cozinha, entregas e validades |
| Barbearia e salão de beleza | Vendas, financeiro, agenda, clientes, estoque, equipe, comissões e relatórios |
| Serviços | Financeiro, agenda, clientes, equipe e relatórios |
| Personalizado | Vendas, financeiro, clientes, equipe e relatórios como ponto de partida |

O símbolo da plataforma é o L modular verde. A marca aparece na entrada, na navegação, no site e no ícone da aba. A empresa pode manter sua própria imagem em **Configurações → Identidade visual**.

## Quem vendeu e quem operou

Em **Equipe → Pessoas**, Ana pode constar como vendedora com comissão. Se Ana também usa o terminal, escolha **Criar acesso** ao lado do nome. No primeiro cadastro, confirme a senha da conta e crie uma senha de gestão para o código `titular`. Defina em seguida o código, cargo, senha e permissões de Ana. Se Bruno registrar a venda e selecionar Ana como profissional, o operador será Bruno e a comissão ficará com Ana.

Consulte [perfis, caixas e histórico](perfis-caixas.md) para os modelos de permissão, segundo login, vínculo aos caixas e conferência de valores.

## Venda fiado e troco

1. Para vender fiado, libere Vendas, Clientes e Financeiro. Cadastre o cliente e inclua os itens na venda.
2. Selecione o cliente, marque **Fiado**, informe um vencimento de hoje em diante e confirme. A venda baixa o estoque e cria uma conta a receber pendente, sem somar dinheiro ao caixa.
3. Entre em **Vendas → Fiados** para consultar os saldos por cliente e filtrar vencidos. A busca em Vendas também aceita “fiado”. No Financeiro, abra o título e escolha **Abrir venda vinculada**. O operador precisa de acesso ao Financeiro e permissão de receber vendas pendentes.
4. Abra a venda, escolha o meio de pagamento e informe o valor recebido. Deixe em branco somente para quitar todo o saldo. Confira o saldo previsto, selecione **Verificar recebimento** ou **Gerar QR Code** e finalize em **Registrar recebimento** após a conferência. Zero, frações de centavo, excesso e nova baixa de uma venda quitada são recusados.
5. Em dinheiro, confira o caixa atribuído e o turno aberto. Cada recebimento em espécie entra uma vez. Pix e cartão não alteram a contagem física. O [fluxo de recebimento](frente-caixa.md) exige confirmação do banco para Pix e conferência manual com referência para cartão. A impressão fica bloqueada até quitar a última parcela. Uma venda quitada com meios distintos mostra **Misto** e preserva o histórico das baixas.
6. Para desfazer a venda inteira, escolha **Estornar venda** e confirme. A operação cancela os lançamentos vinculados, repõe o estoque uma vez e registra apenas a saída já recebida em dinheiro. A devolução bancária é feita separadamente. O sistema impede desativar Vendas, Clientes ou Financeiro enquanto houver fiado aberto.

**Teste de conferência.** Com R$ 50 no caixa, venda R$ 20 no fiado. Receba R$ 5 em dinheiro. O saldo da dívida fica em R$ 15 e o caixa em R$ 55. Receba o restante em Pix. A dívida fica zerada e o caixa continua em R$ 55. Estorne a venda e confira R$ 50 e o estoque inicial.

**Precisão e teclado.** O sistema calcula em milésimos de quantidade e centavos por item. Para 350 g a R$ 12,90/kg, use 0,350 kg e confira R$ 4,52. Unidades inteiras não aceitam fração. Enter em um item avulso inclui o item no carrinho. O operador confirma a venda em um passo separado.

Em uma nova venda paga em dinheiro, **Dinheiro recebido** calcula o troco. Informe o valor recebido. A frente de caixa também oferece **Valor exato**. Se o recebido for insuficiente, o sistema mostra quanto falta e impede a confirmação. Somente o valor da venda entra no saldo. Exemplo de teste com uma venda de R$ 18,70 e recebimento de R$ 20,00 resulta em R$ 1,30 de troco.

## Assinatura e pagamentos

Somente o titular da empresa acessa **Configurações → Assinatura e pagamentos**. A tela mostra o plano Essencial, o valor mensal da assinatura em centavos convertido para reais, a data de início e as competências geradas. O valor inicial do plano é R$ 140 por mês. No ambiente local, **Simular pagamento** grava uma simulação por competência. A simulação não gera transferência, renovação, comprovante fiscal ou liberação de serviço pago.

A [rota de assinatura](../apps/api/src/modules/billing/subscription.controller.ts) usa a conta da sessão, o valor de `subscriptions` e a competência do mês em Brasília. Exibe até 24 registros de `entries` do tipo reservado `invoice`. O banco guarda as competências para as quais a operação foi solicitada. A tela também apresenta o mês corrente. Não há geração retroativa de meses, débito recorrente ou suspensão por atraso.

### Preparação do checkout

- A integração foi preparada para [Mercado Pago Checkout Pro](https://www.mercadopago.com.br/developers/pt/docs/checkout-pro/overview). Comece por uma instalação de homologação com credenciais de teste do provedor. Mantenha `MP_ACCESS_TOKEN` nos segredos do servidor. A opção `LIZZO_ENABLE_BILLING=true` libera o fluxo fora do modo local quando o token está configurado. Deixar a opção ausente mantém a cobrança desligada.
- **Gerar pagamento** solicita uma preferência e **Pagar no Mercado Pago** abre o checkout hospedado. A Lizzo não solicita o número do cartão. Use **Verificar pagamento** após pagar. A API consulta o provedor e verifica referência, valor, moeda BRL, ausência de reembolso e estado aprovado antes de registrar o pagamento.
- O fluxo é manual por mês. Antes da produção, validar uma compra de teste de ponta a ponta, cancelamento, expiração da preferência e conciliação de reembolsos. A baixa automática por webhook e o tratamento de disputas ainda não estão implementados. A contratação inicial em **Assinar** continua simulada.

## Atendimento e notificações

Consulte [Central de atendimento](central-atendimento.md) para a conversa interna, mídia, configuração da API oficial da Meta e contatos externos. Quando chegar uma mensagem com a plataforma aberta, o aviso no canto inferior direito permite abrir a conversa ou dispensar o aviso.

## Manutenção

- Local D1 e R2 em cópia de homologação. A atualização local cria a tabela de WhatsApp em [0007_whatsapp.sql](../drizzle/0007_whatsapp.sql). O mecanismo de atualização do banco verifica as tabelas antes de aplicar etapas pendentes.
- PostgreSQL existente exige revisar as etapas [06 para mídia](../supabase/servidor/06_midias_atendimento.sql) e [07 para WhatsApp](../supabase/servidor/07_whatsapp.sql) no [guia de instalação](../supabase/servidor/README.md). O código não aplica essas etapas em bancos remotos.
- Para testes unitários, use `npm run test:unit` e `npm run test:db-config`. Para validação do projeto, execute `npm run typecheck`, `npm run lint`, `npm run build` e `npm run test:hml`. A homologação local usa dados fictícios e armazenamento temporário. A suíte inclui cadastro, autoria, perfis, suporte, estoque, vendas, fechamento, pagamentos simulados, recuperação e restauração.
- As credenciais locais são exclusivas dos testes. Não copie bases, arquivos de ambiente ou backups para o Git. Nenhuma senha de teste é definida automaticamente para novas instalações.

## Resultado da revisão local

| Verificação | Resultado |
| --- | --- |
| Testes unitários e catálogo | Cobrem seleção de módulos, modelos de layout, caixa, fiado, conciliação, assinatura do webhook, janela de resposta e GTIN. |
| Verificação de tipos e compilação | Concluídas sem erro. A compilação Vinext avisa sobre a configuração webpack ignorada e o tamanho de arquivos JavaScript. |
| ESLint | Sem erros. Restam avisos sobre imagens e navegação. |
| Homologação em banco isolado | Aprovada. Inclui o primeiro operador com ativação conjunta, vínculo único, restrições por perfil, redefinição da conta por e-mail e troca de senha dos perfis internos, encerramento de sessões, dois caixas abertos, webhook assinado com mensagem duplicada, bloqueio de cobrança duplicada na simulação e restauração local. |
| Navegador com dados fictícios | Conferidos os controles de origem e destino, limite da sangria, primeiro acesso, código de usuário, modelos e controles de layout, campos de segurança, abas e destinos de atendimento, aviso de nova mensagem e campo de resposta do WhatsApp. |
| Configuração PostgreSQL | Testada localmente sem conexão à hospedagem. As migrações remotas não foram executadas. |

A homologação usou webhook e contatos fictícios. O vínculo por QR Code, o envio externo, a captura com dispositivos físicos e o checkout com um provedor real ainda exigem validação em ambiente apropriado. Após a alteração de credenciais na cópia local foi preservado um backup separado e as sessões anteriores foram encerradas. A senha compartilhada da cópia de testes não faz parte do código de cadastro.

## Melhorias propostas para o PDV

1. **Parcelamento por vencimento**. Definir um calendário com vários títulos na mesma venda. Os recebimentos parciais de um único título já estão disponíveis.
2. **Pagamento dividido**. Combinar Pix, dinheiro e cartão na mesma venda e calcular troco apenas na parcela em dinheiro.
3. **Transferência entre caixas**. Fazer a saída e a entrada numa transação única com referência comum, evitando uma das pontas sem lançamento.
4. **Fechamento com conferência**. Permitir que o operador declare a contagem antes de ver o saldo esperado e encaminhar divergências para o titular.

Esses quatro itens são sugestões para avaliação.
