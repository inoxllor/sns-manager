# Importação histórica da Transparência SNS

Ferramenta Node.js para recolher snapshots agregados dos datasets prioritários da Transparência SNS. Não é carregada pelo browser nem pelo motor de simulação.

## Requisitos

- Node.js 22 ou superior.
- Chave de API da Transparência SNS, se exigida pela instância.

A especificação OpenAPI v2.0 declara a API key no parâmetro de query `apikey`. O importador lê a chave exclusivamente de `SNS_API_KEY`; nunca a imprime nem a grava nos snapshots.

## Utilização

No terminal, a partir da raiz do repositório:

```bash
SNS_API_KEY='...' node tools/importar-dados-sns.js
```

Para importar apenas um dataset:

```bash
SNS_API_KEY='...' node tools/importar-dados-sns.js manchester
SNS_API_KEY='...' node tools/importar-dados-sns.js tipos
SNS_API_KEY='...' node tools/importar-dados-sns.js valencias
```

Variáveis opcionais:

- `SNS_API_BASE`: base da API (predefinição: `https://transparencia.sns.gov.pt/api/explore/v2.0`).
- `SNS_TIMEOUT_MS`: timeout por pedido em milissegundos (predefinição: 30000).
- `SNS_MAX_TENTATIVAS`: máximo de tentativas por pedido (predefinição: 4).

## Saída e validação

Cada execução cria uma pasta datada em `data/sns/importacoes/`, com, por dataset:

- `metadados.json`: resposta de metadados da API.
- `registos.json`: exportação JSON original, sem conversão de vazios em zero.
- `validacao.json`: contagem de registos, erros e avisos.

A API é consultada pelo endpoint de exportação JSON, que a especificação documenta sem o limite de 100 registos aplicável a `records`. São tentados novamente erros de rede, HTTP 429 e HTTP 5xx, com espera exponencial e respeito por `Retry-After`.

Os erros de schema tornam o dataset inválido e fazem o comando terminar com código diferente de zero. Divergências entre soma de tipologias e total, períodos fora do formato esperado, linhas sem contagens e chaves duplicadas são avisos. Nenhum registo é corrigido ou eliminado.

## Limites deliberados

- A ferramenta não altera `AFLUENCIA`, Manchester, hospitais ou qualquer parâmetro do motor.
- Não faz matching automático/fuzzy dos hospitais.
- Não importa dados pessoais.
- Os snapshots não devem ser usados na calibração antes de revisão da cobertura temporal, provisoriedade, duplicados e correspondências hospitalares.
- A primeira execução real deve confirmar autenticação, formato de exportação e schema. Os testes automatizados usam fixtures e não dependem da rede.
