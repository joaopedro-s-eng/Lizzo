# Recuperação de acesso do Lizzo

## Fluxo para qualquer conta

1. Na entrada, use **Esqueci minha senha** e informe o e-mail de login. Dentro do sistema, use **Meu perfil → Enviar link de redefinição**. A segunda opção usa o e-mail da sessão, sem campo para escolher outro destinatário.
2. Abra a mensagem mais recente no mesmo ambiente que gerou o pedido. O link expira em 15 minutos. Só a validação do token libera o formulário. O simples acesso ao link não o consome.
3. Defina e confirme uma senha diferente, de 6 a 128 caracteres. Ao concluir, todas as sessões dessa conta são encerradas. Entre novamente. Se o link tiver vencido, já tiver sido usado ou a página tiver sido recarregada, solicite outro ou reabra a mensagem se ele ainda estiver válido.

O perfil permite editar o próprio nome e a representação. Uma [conta criada pelo painel](segundo-fundador.md) exige a troca da senha provisória no primeiro acesso. Depois da ativação, a senha de acesso por e-mail só pode ser redefinida pelo link. A troca direta em **Configurações → Segurança** é exclusiva das credenciais dos perfis internos de gestão e operação. A senha da conta, a de gestão e as dos operadores são separadas. Veja [perfis e caixas](perfis-caixas.md). A senha de conexão do banco é independente. O comando de criação do primeiro titular não recupera contas existentes.

Contas criadas com [Google](google.md) também podem definir a primeira senha por esse link. Redefinir a senha não desvincula o Google. Antes de remover o vínculo, confirme que a senha local funciona.

## Configuração de envio

Foi escolhido o [serviço transacional do Resend](https://resend.com/docs/api-reference/emails/send-email). Verifique um [domínio de envio que você controla](https://resend.com/docs/dashboard/domains/introduction), use um remetente desse domínio e crie uma chave de envio limitada ao necessário. Desative rastreamento de cliques para que o link não seja reescrito. O domínio público do site e o domínio de envio podem ser diferentes. Uma URL gratuita da hospedagem, por si só, não dá controle do DNS do provedor.

| Variável de servidor | Como preencher |
| --- | --- |
| `LIZZO_APP_URL` | Origem HTTPS do próprio Lizzo, sem caminho, parâmetros ou fragmento. Em D1 local, use `http://127.0.0.1:5194`. |
| `LIZZO_EMAIL_FROM` | Endereço simples de remetente verificado, sem o nome de exibição. |
| `RESEND_API_KEY` | Chave secreta do serviço. Nunca usar prefixo público, código cliente, Git, captura de tela ou chat. |

- **Netlify e PostgreSQL**. Adicione as três variáveis no servidor do site de homologação, no contexto da publicação principal e com acesso por Functions. Mantenha a chave como segredo e separe os ambientes. Aplique as [migrações na ordem correta](../supabase/servidor/README.md) antes de publicar. Após salvar as variáveis, um novo deploy carrega a configuração.
- **Worker local**. Só se quiser um teste real autorizado, crie `.env.email.local` na raiz com as três opções de e-mail acima e, se desejar, as opções do Google, seguindo o [exemplo](../.env.example). Reinicie com `npm run homologar`. Um link de loopback só funciona no computador que executa o servidor. A conexão de banco em `.env.lizzo.local` não participa desse modo.
- **Sem remetente**. Login e edição de perfil continuam disponíveis. Ao solicitar recuperação o servidor informa a indisponibilidade. Não há link alternativo no painel ou no console. Mantenha acesso a uma conta de teste até validar a entrega.

## Como validar

Para conferir sem envio externo e sem destinatários reais, execute os [testes locais](homologacao.md). As duas suítes usam um receptor HTTP efêmero de loopback com chave fictícia e endereços reservados ao teste. A suíte PostgreSQL também testa o vencimento. Não configure o receptor de testes em produção.

Para validar a entrega real em homologação, use uma conta fictícia com caixa sob seu controle e dois navegadores independentes. Solicite dois links, teste a rejeição do primeiro e use o segundo. Confirme a origem do link, a chegada no destinatário correto, o encerramento das duas sessões e a rejeição da senha anterior e do link usado. Se não chegar, confira spam e eventos de entrega do provedor sem copiar o conteúdo da mensagem. A resposta aceita é neutra para endereços existentes e desconhecidos e não confirma recebimento.

## Garantias e limites

O servidor gera 32 bytes aleatórios, salva em `accounts` apenas o resumo do token e seu vencimento e envia o token no fragmento da URL. O navegador remove o fragmento da barra de endereços e envia o token no corpo da requisição de validação. Não registre corpos, URLs completas, segredos nem tokens. A alteração condicional de senha e a revogação de sessões são transacionais. Um novo pedido substitui o anterior. Limites por janela de 15 minutos permitem três pedidos por endereço, dezoito por origem de rede e quarenta verificações ou usos por origem. Redes compartilhadas podem atingir o limite em conjunto.

A entrega roda após a resposta por meio do [after do Next.js](https://nextjs.org/docs/app/api-reference/functions/after) ou do mecanismo do Worker. Uma falha observada no envio invalida o token correspondente e registra um erro genérico. Ainda faltam acompanhamento de devoluções, fila durável com retentativas, verificação de e-mail no cadastro e segundo fator. O provedor recebe o endereço e o link. Restrinja acesso aos registros e reveja a retenção. Para a revisão de segurança, consulte as [orientações da OWASP sobre recuperação](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
