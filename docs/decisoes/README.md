# Decisões de arquitetura

Uma decisão de arquitetura (ADR) registra o contexto, a escolha e o custo de mantê-la. As regras que o cliente percebe ficam nas [especificações](../../specs/README.md). O [mapa de arquitetura](../../ARCHITECTURE.md) descreve a estrutura vigente.

| Registro | Estado | Pergunta |
| --- | --- | --- |
| [0001 · Etiquetas e fiado](0001-etiquetas-e-fiado.md) | Aceita para homologação | Onde ficam os modelos e como preservar o saldo de vendas a prazo? |
| [0002 · Monólito modular](0002-monolito-modular.md) | Adotada na base local | Como separar responsabilidades e manter os dois ambientes de execução? |
| [0003 · Firebird hospedado](0003-firebird-hospedado.md) | Em homologação | Como converter uma cópia sem exigir instalação na loja? |

Use o [modelo](MODELO.md) quando uma mudança afetar limites entre pacotes, autenticação, isolamento, persistência, integrações ou implantação. Uma correção interna que mantém essas decisões pode ficar registrada na própria alteração. Se uma escolha mudar, vincule o novo registro ao original e marque o anterior como substituído.
