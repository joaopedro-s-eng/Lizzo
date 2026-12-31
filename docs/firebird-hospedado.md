# Firebird hospedado no Lizzo

**Só o push do aplicativo não ativa a conversão.** O painel e a API do Lizzo sobem pela Netlify. O leitor Firebird roda em outro serviço Docker, compartilhado pelas lojas. Configure uma vez por ambiente. Com a opção desativada, a API não emite autorizações, a tela indica “Em breve” e o JSON continua disponível.

[Passos da loja](migracao-firebird.md) · [Critérios de aceite](../specs/026-firebird-web/spec.md) · [Decisão técnica](decisoes/0003-firebird-hospedado.md) · [Configuração de implantação](../render.yaml)

## 1. Publicar o conversor

O [Blueprint do Render](https://render.com/docs/infrastructure-as-code) é uma opção pronta para o mesmo repositório. É possível usar outro serviço compatível com Docker Linux e HTTPS. O projeto não cria conta, não contrata plano e não ativa o serviço sozinho.

1. Envie o código revisado para a branch que alimenta o serviço. O [render.yaml](../render.yaml) acompanha a `main`. Para testar uma branch diferente, selecione a mesma revisão para o serviço de homologação.
2. No painel do Render, abra **New → Blueprint**, conecte o repositório do Lizzo e revise o único Web Service proposto. O contexto é `tools/firebird` e a última etapa do [Dockerfile](../tools/firebird/Dockerfile) é `hosted`.
3. Preencha `LIZZO_APP_URL` com a origem exata do site autorizado, incluindo HTTPS e sem caminho. Exemplo fictício `https://loja.example.com`. A mesma origem deve ser usada pelo navegador e pela Netlify. Cada ambiente tem uma origem e um segredo próprios.
4. O Blueprint gera `LIZZO_FIREBIRD_SECRET`. Copie o valor pelo painel do serviço diretamente para a variável secreta da Netlify. Se hospedar por conta própria, gere uma chave aleatória de pelo menos 32 bytes e represente-a em hexadecimal. Não reutilize a senha do banco.
5. Anote a URL HTTPS pública do serviço, sem caminho. Verifique `/health` nessa URL. A resposta esperada é HTTP 204. A página fica vazia. Isso confirma que o serviço HTTP iniciou. O teste de conversão abaixo também é necessário.

O [plano gratuito](https://render.com/docs/free) indicado no arquivo serve para homologação com dados fictícios e pode suspender o serviço após inatividade. Para uso em produção, escolha e aprove um plano adequado à carga e ao tratamento dos dados antes de ativar a função. Não use credenciais ou bases reais em previews.

## 2. Configurar a Netlify

No projeto, abra **Project configuration → Environment variables**. Utilize o contexto **Production** no projeto de destino e disponibilize as variáveis às Functions. No ambiente de homologação, use valores separados. Nenhuma dessas variáveis recebe o prefixo `NEXT_PUBLIC_`.

| Variável | Valor esperado | Onde definir |
| --- | --- | --- |
| `LIZZO_APP_URL` | Origem HTTPS do site que o titular abre. Preserve a configuração de login existente. | Netlify e conversor |
| `LIZZO_FIREBIRD_URL` | Origem HTTPS do serviço Docker, sem `/health` ou `/v1`. | Netlify |
| `LIZZO_FIREBIRD_SECRET` | Mesmo segredo aleatório de 32 a 256 caracteres ASCII visíveis. Marcar como secreto. | Netlify e conversor |
| `LIZZO_FIREBIRD_ENABLED` | `true` somente no ambiente a validar. Qualquer outro valor mantém a opção bloqueada. | Netlify |

Depois de salvar, inicie um novo deploy no painel da Netlify. Recarregue o Lizzo e entre como titular. O navegador recebe apenas a disponibilidade e o endereço de destino, além da autorização curta a cada envio. **Não envie URL do banco, certificado, chave do Supabase, tokens do Google ou cookies ao contêiner.** Não há SQL novo.

## 3. Teste de aceite por ambiente

1. Com a chave desligada, entre em **Configurações → Importar e exportar**. Confira “Em breve” e abra o [exemplo JSON](../examples/migracao/cadastros.json). Uma solicitação válida do titular a `POST /api/firebird` deve retornar 503 sem autorização.
2. Ligue primeiro em homologação. Na aba **Importar**, selecione **Firebird (.fdb) → Baixar modelo vazio**. Abra a cópia pelo painel. A inspeção deve listar PRODUTOS, CLIENTES e FORNECEDORES.
3. Em uma empresa fictícia vazia, importe o exemplo JSON, confirme a inclusão e habilite Relatórios e exportação. Na aba **Exportar**, escolha as três categorias e use **Gerar e baixar .fdb**.
4. Na aba **Importar**, escolha o arquivo baixado. Clique em **Enviar cópia e ler tabelas**, confira os campos e selecione **Gerar prévia**. A mesma empresa deve mostrar três registros ignorados e nenhum cadastro novo. Confira que o estoque não mudou.
5. Confira em uma segunda empresa de testes vazia a prévia de três cadastros e a confirmação do destino antes da gravação. Teste a recusa para um funcionário e para um fundador em suporte.
6. Antes de autorizar clientes, valide HTTPS, origem, carga representativa, limite de upload do provedor, memória, tempo, ausência de dados pessoais nos logs e política de descarte. Repita o teste com dados fictícios na origem definitiva após o deploy.

## 4. Privacidade e capacidade

Apenas selecionar a cópia não envia arquivos. O titular autoriza o envio à origem indicada na tela. A inspeção e a extração enviam a cópia completa em duas requisições distintas. A separação por coluna limita o resultado retornado. Se a empresa não puder enviar a base inteira, prepare uma cópia reduzida ou use o [conversor local](migracao-firebird.md). O arquivo de exportação contém apenas as categorias escolhidas.

A autorização vincula origem, operação, tamanho, categorias e resumo SHA-256 do corpo. Expira em 120 segundos para iniciar o envio. A API limita o titular a 12 autorizações por minuto. Cada processo atende uma conversão por vez e rejeita reutilização enquanto a autorização estiver vigente. O controle de repetição em memória é local à instância e não persiste em reinícios. Use uma réplica até implantar controle distribuído.

O processo de conversão usa diretório temporário exclusivo, ambiente sem segredos, rede bloqueada por filtro Linux e limite de CPU. A aplicação remove os arquivos ao concluir ou falhar. Não monta volumes permanentes. O provedor precisa permitir o filtro e arquivos temporários, aceitar mais de 128 MiB por solicitação com a moldura e oferecer espaço para a entrada e a cópia de trabalho. Teste pelo menos 768 MiB de RAM e 480 MiB em temporários no ensaio de capacidade. Limites do aplicativo são 180 segundos para o envio e 120 para a conversão. Uma interrupção no navegador pode deixar o trabalho já aceito terminar no serviço. O conversor nunca grava no banco do Lizzo.

## 5. Falhas e reversão

| Sintoma | Conferência |
| --- | --- |
| “Em breve” ou 503 | Confirme a ativação, o endereço e o segredo no contexto correto. Republique e recarregue a sessão. |
| 403 | Confira titularidade, módulos e igualdade da origem e da chave. Se a autorização venceu, tente de novo. |
| Falha de rede ou de origem | Confirme o HTTPS, a origem exata, a disponibilidade do serviço e a resposta à preflight OPTIONS. |
| 413 ou 422 | Confira o limite do provedor, o formato, a versão, o filtro e o suporte do host ao isolamento. Use uma cópia restaurada. |
| 429 | Aguarde o fim da conversão ou a renovação do limite por minuto. |

Para suspender, ajuste `LIZZO_FIREBIRD_ENABLED=false` e faça novo deploy. Em urgência, suspenda também o serviço ou rotacione a chave para invalidar as autorizações ainda válidas. Os lotes já confirmados permanecem na empresa. O caminho JSON continua independente.
