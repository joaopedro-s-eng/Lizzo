# PostgreSQL sob demanda no Lizzo

**Recomendação para a homologação atual** — manter o banco no Supabase e medir uso e latência. A API na Netlify grava diretamente no PostgreSQL. O computador da loja pode ser desligado. Não há pasta de arquivos JSON para sincronizar nem programa local obrigatório. A versão online ainda precisa de internet para registrar uma operação.

## Qual parte pode ficar ociosa

| Serviço | Comportamento relevante para o Lizzo |
| --- | --- |
| Supabase | No [plano gratuito](https://supabase.com/docs/guides/deployment/going-into-prod), o projeto pode ser pausado após baixa atividade em sete dias. A reativação pode exigir o painel. Confira a [cobrança de computação](https://supabase.com/docs/guides/platform/manage-your-usage/compute) do plano em uso. |
| Neon | O [plano gratuito](https://neon.com/docs/introduction/plans) suspende a computação após cinco minutos de inatividade. A retomada pode acrescentar latência. Nos demais planos, confira a configuração da instância, as franquias e a cobrança de computação, armazenamento e transferência. |
| Netlify | O site e a API usam a conexão indicada por `LIZZO_DATABASE_URL`. O consumo da hospedagem é independente do banco. |

Na mesma instância, uma venda em qualquer empresa, uma verificação automática ou um relatório pode mantê-la ativa. O custo depende do tempo em que a computação permanece ligada e da capacidade usada. Uma consulta de dois segundos pode manter a instância ativa por minutos. Não existe garantia de custo total zero durante a noite.

## O que mudou no código

- A [tela da empresa](../apps/web/src/features/workspace/use-access-monitor.ts) confere as permissões a cada 30 segundos quando está visível e em uso. Após 90 segundos sem clique, toque, teclado ou rolagem, suspende essas consultas. Ao voltar à aba ou retomar a interação, confere novamente. A sessão continua com o prazo original. O servidor verifica cada operação, inclusive durante a inatividade.
- O [pool PostgreSQL](../apps/api/src/infrastructure/database/pool.mjs) mantém de zero a duas conexões por processo e libera conexões ociosas após dez segundos enquanto o processo está ativo. Há tolerância de até 15 segundos para iniciar a conexão com o Neon. O aplicativo não repete gravações às cegas após um erro de rede.
- O login Google usa o projeto indicado por `SUPABASE_URL`. A conexão SQL é independente. Usar Neon para os registros e Supabase Auth para identidade mantém duas dependências externas. Se o projeto de autenticação pausar, a entrada com Google pode ficar indisponível.
- O [teste de configuração](../tests/postgres/config.mjs) roda com `npm run test:db-config` sem se conectar à nuvem. Ele não mede disponibilidade, custos nem tempo de retomada real.

## Como avaliar o Neon separadamente

1. Use um projeto de teste isolado com dados fictícios e um responsável com permissão para instalar o esquema. Confira a [gestão de papéis](https://neon.com/docs/manage/roles). Crie o papel restrito pela instalação SQL. Não execute a aplicação com a conta proprietária do provedor.
2. Em um banco vazio, ensaie as etapas 01 a 05 do [guia do servidor](../supabase/servidor/README.md). Confira se a função de instalação pode criar papéis, políticas, tabelas e índices. Crie um titular de teste separado. Não rode a etapa 02 num ambiente existente para testar conectividade, pois ela troca a senha.
3. Aponte apenas o ambiente experimental para o [endpoint com pool](https://neon.com/docs/connect/connection-pooling). Use o host e o banco informados pelo provedor, com usuário `lizzo_server` e a senha gerada para esse papel. O exemplo abaixo é fictício.

```text
LIZZO_DATABASE_URL=postgresql://lizzo_server:SENHA@ep-exemplo-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

4. A porta padrão do Neon é 5432. O servidor exige validação do certificado nas conexões remotas. Use a cadeia de confiança apropriada ao provedor. Não copie o certificado específico do Supabase para outro serviço. Nunca desabilite a validação TLS.
5. Rode `npm run supabase:check` nesse ambiente. O nome do comando foi mantido e ele verifica a instalação PostgreSQL apontada pela URI. Espere 13 tabelas, privilégios do servidor e um titular.
6. Confira acesso com senha, vínculo Google, duas empresas separadas, uma venda e o impacto no estoque. Deixe todas as abas sem uso e pause monitoramentos que consultam o banco de teste. Confira a suspensão no painel, volte à loja e meça o primeiro acesso. Teste também o erro de conexão e a recuperação sem duplicar uma venda.

Trocar uma URI não transfere dados. Uma mudança definitiva exige backup, ensaio de restauração, conciliação de registros e imagens, janela de corte e plano de retorno. Preserve o projeto de autenticação se quiser manter os vínculos já emitidos. Não há migração automática, replicação ou troca de provedor nesta revisão.
