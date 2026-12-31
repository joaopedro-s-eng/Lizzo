# ADR 0003 · Conversão Firebird fora do servidor principal

**Estado** · Implementada para homologação. Ativação remota pendente.

## Contexto

A loja precisa abrir uma base sem instalar uma ferramenta. O arquivo pode ter 128 MiB. O [limite de uma função síncrona da Netlify](https://docs.netlify.com/build/functions/configuration/) para binários impede encaminhar esse volume numa única requisição normal. O leitor depende de bibliotecas nativas.

## Alternativas

- Conversor avulso em Docker permanece disponível para empresas que precisam manter a cópia no local.
- A prova com uma máquina virtual no navegador abriu o arquivo de teste de 1,7 MB em cerca de 27 segundos, com imagem de 112 MB descompactada. Esse protótipo ficou fora da aplicação.
- Um serviço dedicado permite usar o mesmo leitor Firebird 3 e 4, com limites de recursos e nenhum acesso ao banco do Lizzo. A equipe passa a manter uma implantação adicional.

## Decisão

Autorizar a conversão no Lizzo e enviar uma cópia diretamente ao serviço dedicado. A API principal valida o titular, os módulos e a ação. O conversor recebe um comprovante curto vinculado ao conteúdo, sem cookies. O arquivo passa pelo serviço na inspeção e novamente na extração. Não se mantém um arquivo entre as duas solicitações. O cliente verifica os dados extraídos antes de solicitar a gravação ao Lizzo.

A interface pode anunciar o recurso desligado. A API recusa autorizações quando a configuração está incompleta ou a ativação está desligada. A aplicação principal funciona com JSON sem esse serviço.

## Consequências

O filtro limita a extração, mas a cópia transmitida inclui dados de outras tabelas. A loja precisa ter autorização para enviar o arquivo inteiro. O serviço tem uma conversão simultânea por instância. O controle de repetição é local ao processo e expira em até dois minutos. Escalar para várias instâncias exige rever esse controle. O [guia de operação](../firebird-hospedado.md) cobre ativação, validação e reversão.
