# Guia de operação da Lizzo

## Agenda em poucos cliques

1. Em **Agenda**, escolha **Dia** ou **Semana**. As setas avançam ou voltam uma semana. Clique em um dia para ver os atendimentos. Use **Lista** para pesquisar registros.
2. Filtre pelo profissional e clique em **Agendar**. O formulário aproveita o dia e o profissional selecionados.
3. Escolha um serviço recente para recuperar duração e valor. Na primeira utilização há sugestões genéricas. Também é possível digitar o nome e ajustar os demais campos.
4. Selecione o cliente e o profissional quando os módulos estiverem disponíveis. Use **Hoje**, **Amanhã** ou **Em 7 dias**. Os atalhos de duração vão de 15 a 90 minutos. O campo manual aceita entre 1 e 1.440 minutos, com término até meia-noite.
5. Escolha **Primeiro livre**, outro horário sugerido ou digite o horário exato. Revise os dados e confirme. Os atalhos sugerem inícios de meia em meia hora das 8h às 19h, no horário de São Paulo. Esse intervalo é uma conveniência da interface. A edição manual também permite registrar horários anteriores ou fora da faixa.
6. Use **Confirmar**, **Concluir** ou **Editar** para mudar a situação. Para cancelar, escolha **Cancelado** na edição. **Repetir** prepara um novo atendimento para sete dias depois. Copia serviço, valor, cliente, profissional, duração e hora, começa como agendado e deixa as observações em branco. Só grava quando confirmado.

A interface e o servidor conferem a duração inteira. Dois profissionais podem atender ao mesmo tempo. Reservas sem profissional compartilham uma agenda. Atendimentos consecutivos são permitidos e cancelamentos liberam o horário. Uma atualização concorrente exige recarregar os dados e rever a vaga. A conclusão de um atendimento não gera cobrança automática.

## Perfis e pessoas

| Onde | O que fazer |
| --- | --- |
| Equipe e acessos → Perfis de acesso | Use Operacional, Operador de caixa, Estoquista, Consulta, Administrador ou crie um modelo. Cada modelo reúne módulos, ações e um limite por saída opcional. Não há senha de modelo. |
| Equipe e acessos → Equipe | Adicione a pessoa ou vincule um cadastro existente. Informe nome, e-mail, cargo e senha individual. Confira o código automático e as permissões sugeridas. Aplique exceções antes de salvar. |
| Caixa | Selecione um responsável ativo com acesso ao Financeiro e ao caixa. Cada operador vê os caixas atribuídos a ele. |
| Equipe e acessos → Histórico | Filtre as últimas 150 ações por pessoa para verificar autoria, horário e operação. |

O modelo preenche as permissões no cadastro. Cada pessoa mantém sua própria cópia. Para aplicar alterações posteriores do modelo, selecione-o novamente na edição da pessoa e salve. As funções desativadas pela empresa permanecem indisponíveis.

- **1** identifica o titular. A primeira ativação exige confirmação da senha da empresa e uma senha de gestão distinta. O identificador antigo `titular` continua aceito.
- **0** é reservado a um administrador por empresa, cadastrado pelo titular com senha individual. Esse acesso não concede administração da plataforma nem poderes exclusivos do titular. A pessoa pode trocar a própria senha em Configurações.
- **2 em diante** são códigos automáticos. O sistema preserva códigos antigos como `001`. Acessos antigos que usavam exatamente `1` ou `0` sem o perfil administrativo recebem o primeiro número livre na leitura da equipe. A próxima gravação da equipe persiste a atualização. Informe os novos códigos aos envolvidos. O vínculo, a senha e o histórico anterior são preservados.

O login individual aceita nome ou código e senha. A conferência de credenciais compara e-mail e senha informados com a conta ou o acesso selecionado. Requer e-mail cadastrado e senha local, limita tentativas e não revela a senha existente. Não envia mensagem para comprovar posse da caixa de e-mail. Para alterar nome, cargo ou e-mail vinculados, use o acesso da pessoa. Telefone, endereço e comissão permanecem no cadastro.

## Caixa e financeiro

Com Financeiro e Caixa ativos, abra o turno antes de vender. Selecione o caixa autorizado e informe o fundo inicial. Para cada meio de pagamento, o saldo corresponde ao fundo aplicável mais entradas menos saídas. Somente dinheiro compõe a gaveta. O fechamento compara a contagem com o saldo esperado. Pix, cartões, transferências e outros meios têm controle próprio no turno e não consultam o saldo bancário.

| Operação | Resultado |
| --- | --- |
| Suprimento, reforço e aporte | Indique origem e motivo. Suprimento e reforço usam dinheiro. O aporte também admite os demais meios. Não geram receita de venda. |
| Sangria e retirada do proprietário | Informe destino e motivo. Sangria é sempre em dinheiro. Essas retiradas não geram despesa operacional. Não há crédito automático em outro caixa. |
| Despesa, fornecedor, adiantamento, transporte, alimentação, manutenção, consumo e outras saídas | Indique o destino e a justificativa. Fornecedor e funcionário são obrigatórios nas respectivas categorias. O pagamento baixa a conta pendente vinculada ou gera um único lançamento pago. |
| Outras entradas | Vincule uma conta a receber ou gere um lançamento financeiro. |
| Venda fiado | Selecione cliente e vencimento na venda. Ao receber, selecione o débito e o meio. A baixa integral atualiza a venda, a conta e o turno uma única vez. |

O sistema exige valor positivo nos movimentos. Abertura e contagem podem ser zero. Cada saída respeita o saldo do meio escolhido no turno e o limite individual. Para comprovantes, use JPEG, PNG ou WebP de até 4 MB. Confira o caixa, a origem, o destino e o motivo antes de confirmar. As sugestões de texto são editáveis.

Em **Histórico de caixa**, abra um movimento manual do turno aberto, selecione o estorno e justifique. O sistema registra a operação inversa, liga os dois códigos, reabre a obrigação anterior ou cancela o lançamento criado na operação. Não permite duplicar o estorno. Para vendas, use o estorno da venda, que também trata os produtos vinculados. A devolução bancária é externa.

## Relatórios

O relatório geral continua disponível. **Caixa por período** inicia com o intervalo geral e oferece filtros locais por data, tipo, categoria, caixa, funcionário, meio, situação e texto. Consulte os valores do dia, últimos sete dias, mês ou intervalo livre. Exporte o histórico detalhado ou selecione Categoria, Funcionário, Pagamento, Caixa ou Data para exportar o CSV agrupado, conforme as permissões.

Os totais de movimentos confirmados excluem abertura, fechamento, estornos e originais estornados. A tabela de turnos usa o turno completo para conferir a contagem. Os saldos por meio incluem o efeito das operações inversas. Os indicadores de hoje e do mês usam os demais filtros, independentemente do intervalo escolhido.

## Implementação e validação

A fachada com recibo usa a cor do tema. O ícone da aba usa o verde da plataforma. A imagem da empresa continua personalizável.

Os registros usam as estruturas existentes de equipe e lançamentos. A API valida permissões e grava as alterações financeiras com revisão, identificador de requisição e lote transacional. O anexo é armazenado separadamente em `/api/comprovante`, com acesso por empresa e caixa. Um anexo enviado antes de uma operação rejeitada pode ficar sem vínculo. A rota `/api/conferir` valida as credenciais da sessão. Não há nova migração de esquema nem serviço externo obrigatório.

Execute `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:db-config`, `npm run build` e `npm run test:hml`. A homologação usa uma base local isolada. Confira agendamentos consecutivos, sobreposição, repetição, cancelamento, dois caixas, saldo por meio, baixa de obrigação, estorno, bloqueio de duplicidade e totais. O roteiro de implantação e backup está no [README](../README.md).
