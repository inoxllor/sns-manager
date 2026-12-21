# Integração de dados reais do SNS — Fase 1

**Estado:** auditoria documental e primeiro importador Node.js implementado em PR; extração real e validação de schema ainda pendentes.  
**Data da auditoria:** 2026-12-21.  
**Objetivo aprovado:** calibração histórica + modo Live, sem dependência de rede no motor de simulação.

## 1. Decisões de arquitetura

1. O motor de jogo continua determinístico e autónomo. Não faz pedidos HTTP e não depende da disponibilidade de fontes externas.
2. Dados históricos são importados por ferramentas Node.js, normalizados e versionados em `data/sns/`.
3. Dados Live são uma fonte operacional separada, consumida por um repositório/serviço fora do motor.
4. Toda a leitura usa a ordem: remoto válido → cache válido → snapshot local → parâmetros-base do jogo.
5. Cada observação conserva fonte, identificador do dataset, data de referência, data de recolha, estado de revisão/provisoriedade e versão do esquema.
6. A associação de hospitais é feita por identificadores internos estáveis e correspondência explícita de entidade + estabelecimento. Nunca usar nomes aproximados como chave silenciosa.
7. Nenhum dado pessoal ou identificador de doente é necessário; importar apenas estatísticas agregadas.

## 2. Transparência SNS — datasets prioritários

Base API documentada: `https://transparencia.sns.gov.pt/api/explore/v2.0`. A documentação OpenAPI v2.0 confirma endpoints de catálogo, metadados, registos e exportação. O Swagger declara um esquema de API key no parâmetro de query `apikey`. O importador lê a chave da variável de ambiente `SNS_API_KEY`; nunca a escreve nos ficheiros, nos logs ou no browser. A primeira execução real deve confirmar se a instância exige a chave e se o formato de autenticação continua válido. A API suporta paginação; em consultas sem agregação, o limite máximo por pedido é 100 registos e a janela de offset é limitada a 10.000. Para extrações completas deve preferir-se o endpoint `exports`, em vez de percorrer páginas indefinidamente.

Swagger: https://transparencia.sns.gov.pt/api/v2/swagger.json

### 2.1 Atendimentos em Urgência Hospitalar por Triagem de Manchester

- ID: `atendimentos-em-urgencia-triagem-manchester`
- Página: https://transparencia.sns.gov.pt/explore/assets/atendimentos-em-urgencia-triagem-manchester/
- Uso: distribuição histórica por prioridade e instituição; principal fonte para calibrar a composição da procura.
- Campos observados na resposta de exemplo:
  - `tempo` (mês, formato YYYY-MM)
  - `regiao`
  - `instituicao`
  - `localizacao_geografica`
  - `no_de_atendimentos_em_urgencia_su_triagem_manchester_vermelha`
  - `no_de_atendimentos_em_urgencia_su_triagem_manchester_laranja`
  - `no_de_atendimentos_em_urgencia_su_triagem_manchester_amarela`
  - `no_de_atendimentos_em_urgencia_su_triagem_manchester_verde`
  - `no_de_atendimentos_em_urgencia_su_triagem_manchester_azul`
  - `no_de_atendimentos_em_urgencia_su_triagem_manchester_branca`
  - `no_de_atendimentos_em_sem_triagem_manchester`
- Endpoint de consulta (exemplo):
  `GET /catalog/datasets/atendimentos-em-urgencia-triagem-manchester/records?limit=100&offset=0`
- O portal apresenta 6.540 registos na auditoria. O endpoint da interface consultado usa v2.1; a especificação fornecida pelo projeto é v2.0. O importador usa v2.0, alinhada com o Swagger documentado; a primeira extração deve confirmar a resposta real e o schema.
- Atenção semântica: estes campos são contagens de atendimentos registados, não uma medição direta de chegadas por intervalo de 15 minutos. Não copiar diretamente as percentagens para a distribuição de chegadas sem estudar período, cobertura e denominadores.

### 2.2 Atendimentos por Tipo de Urgência Hospitalar

- ID: `atendimentos-por-tipo-de-urgencia-hospitalar-link`
- Página: https://transparencia.sns.gov.pt/explore/assets/atendimentos-por-tipo-de-urgencia-hospitalar-link/
- Uso: perfis de atividade por urgência geral, pediátrica, obstétrica e psiquiátrica; comparação da composição de atividade entre instituições.
- Campos/colunas apresentados no dataset:
  - Período
  - Região
  - Instituição
  - Localização Geográfica
  - Urgências Geral
  - Urgências Pediátricas
  - Urgência Obstetrícia
  - Urgência Psiquiátrica
  - Total Urgências
- Endpoint de consulta (exemplo):
  `GET /catalog/datasets/atendimentos-por-tipo-de-urgencia-hospitalar-link/records?limit=100&offset=0`
- O dataset apresentava 6.601 registos. O mês n-2 é provisório e pode ser atualizado. O importador deve conservar a data de recolha e não tratar o mês provisório como definitivo.
- Os nomes técnicos dos campos devem ser confirmados no endpoint de metadados/schema na primeira extração automatizada; as colunas acima são os rótulos confirmados na vista de dados.

### 2.2.1 Esquema técnico confirmado para atividade por tipo

A vista de exportação/API apresenta os nomes técnicos:
- `tempo` (YYYY-MM)
- `periodoformat2`
- `regiao`
- `instituicao`
- `localizacao_geografica`
- `urgencias_geral`
- `urgencias_pediatricas`
- `urgencia_obstetricia`
- `urgencia_psiquiatrica`
- `total_urgencias`

A amostra pública de setembro de 2026 inclui, por exemplo, a ULS de Castelo Branco com 36.624 atendimentos gerais, 10.886 pediátricos, 2.585 obstétricos e 360 psiquiátricos, total 50.455. Isto confirma que os valores publicados são contagens mensais agregadas à instituição. Os campos em falta aparecem vazios na exportação; devem ser tratados como desconhecidos/não reportados, nunca convertidos automaticamente em zero. A soma dos componentes pode ser comparada com `total_urgencias` como controlo de qualidade.

### 2.3.1 Problemas de qualidade observados na vista pública

A inspeção das linhas públicas encontrou incoerências que impedem usar diretamente cada linha como uma relação validada serviço↔unidade:
- Há registos em que `unidade_hospitalar` aponta para um estabelecimento, mas `nome_do_servico_de_urgencia` identifica o serviço de outro hospital (por exemplo, linhas com unidade de Évora e serviço de urgência de Beja; ou unidade de Elvas e serviço SUB de São Pedro do Sul).
- Algumas coordenadas apresentadas não parecem corresponder à localidade/morada do estabelecimento na mesma linha (por exemplo, registo de Portalegre com coordenadas de outra zona do país).
- As 1.077 linhas representam valências e não estabelecimentos; há repetição deliberada da unidade e da localização para cada valência.

Consequências:
1. Não usar `nome_do_servico_de_urgencia` para inferir o hospital a partir da unidade, nem vice-versa.
2. Não copiar coordenadas antes de verificar a coerência com morada/localidade e de deduplicar por estabelecimento.
3. Guardar os campos originais e sinalizar cada inconsistência; nunca corrigir silenciosamente com base em heurísticas.
4. Para o cadastro geográfico, exigir pelo menos consistência de localidade + código postal + coordenadas. Para tipologia/valências, exigir coerência entre entidade, unidade e serviço.
5. O mapeamento para o jogo deve manter estados distintos: `validado`, `validado-parcial`, `conflito-na-fonte`, `sem-correspondencia`.

### 2.3 Caracterização das Valências de Urgência

- ID: `caracterizacao-das-valencias-de-urgencia`
- Página: https://transparencia.sns.gov.pt/explore/assets/caracterizacao-das-valencias-de-urgencia/
- Uso: enriquecimento do cadastro e mapa de hospitais; tipologia de urgência, valências, faixas etárias, acessos e georreferenciação.
- O dataset apresentava 1.077 registos. Não são 1.077 hospitais: há várias linhas por estabelecimento/serviço, uma por valência ou característica.
- Campos técnicos apresentados na vista de esquema:
  - `regiao`, `natureza_juridica`, `entidade_grupo_hospitalar`, `unidade_hospitalar`
  - `localizacao_geografica`, `endereco`, `codigo_postal`, `localidade`
  - `telefone`, `email`, `freguesia`
  - `nome_do_servico_de_urgencia`, `tipo_de_urgencia`, `nome_da_valencia`, `intervalo_idades`
  - `acesso_por_iniciativa_do_utente`, `acesso_por_via_saude_24`, `acesso_por_iniciativa_csp`
  - `acesso_por_iniciativa_medicos_urgencia`, `acesso_por_iniciativa_medicos_hospital`
- Endpoint de consulta (exemplo):
  `GET /catalog/datasets/caracterizacao-das-valencias-de-urgencia/records?limit=100&offset=0`
- Normalização necessária: agrupar por entidade + unidade hospitalar + serviço de urgência; agregar valências como lista sem duplicar hospitais. Não escolher a tipologia mais alta por heurística: preservar as tipologias e valências que a fonte efetivamente lista.

### 2.4 Monitorização sazonal e síndrome gripal

- Monitorização sazonal: https://transparencia.sns.gov.pt/explore/assets/monitorizacao-sazonal-csh/
- Síndrome gripal: https://transparencia.sns.gov.pt/explore/assets/atividade-sindrome-gripal-csh/
- Uso: validação externa de sazonalidade e criação futura de cenários/eventos.
- A monitorização sazonal identificada tem atualização antiga (2019). Tratar como fonte histórica/legada, não como fonte operacional atual. Confirmar esquema e cobertura antes de importar.
- O dataset de síndrome gripal pode apoiar cenários sazonais, mas os indicadores e a periodicidade devem ser auditados no momento da extração.

## 3. Contratos de dados internos propostos

Os contratos abaixo são modelos internos propostos, não cópias literais dos esquemas externos.

### 3.1 Registo histórico Manchester

```js
{
    fonte: 'transparencia-sns',
    dataset: 'atendimentos-em-urgencia-triagem-manchester',
    periodo: '2026-09',
    instituicaoFonte: 'Unidade Local de Saúde ...',
    regiaoFonte: 'Região de Saúde Norte',
    contagens: {
        vermelha: 0,
        laranja: 0,
        amarela: 0,
        verde: 0,
        azul: 0,
        branca: 0,
        semTriagem: 0
    },
    recolhidoEm: '2026-12-21T00:00:00.000Z',
    provisorio: false
}
```

As contagens têm de ser inteiros não negativos. Valores ausentes não podem ser convertidos silenciosamente em zero. A distribuição é calculada apenas depois de validar o total e a cobertura das categorias.

### 3.2 Atividade por tipo

```js
{
    fonte: 'transparencia-sns',
    dataset: 'atendimentos-por-tipo-de-urgencia-hospitalar-link',
    periodo: '2026-09',
    instituicaoFonte: 'Unidade Local de Saúde ...',
    atividade: {
        geral: 0,
        pediatrica: 0,
        obstetrica: 0,
        psiquiatrica: 0,
        total: 0
    },
    recolhidoEm: '2026-12-21T00:00:00.000Z',
    provisorio: true
}
```

Validar se o total publicado coincide com a soma dos componentes; conservar a diferença se não coincidir e sinalizar o registo para análise, sem corrigir a fonte.

### 3.3 Estabelecimento e valências

```js
{
    hospitalId: 'braga',
    entidadeFonte: 'Hospital de Braga, E.P.E.',
    unidadeFonte: 'H. Braga',
    servicoUrgenciaFonte: 'Urgência do Hospital de Braga',
    tipologias: ['Serviço de Urgência Polivalente'],
    valencias: ['Anestesiologia', 'Unidade de Cuidados Intensivos - Adultos'],
    coordenadas: { latitude: 41.562328338623, longitude: -8.399443 },
    morada: 'Sete Fontes - São Victor',
    codigoPostal: '4710-243',
    localidade: 'Braga',
    estadoCorrespondencia: 'validado-manualmente'
}
```

Este exemplo ilustra o formato e os dados apresentados na vista pública; não constitui ainda um registo de mapeamento aprovado para produção.

### 3.4 Observação Live de tempos de espera

```js
{
    fonte: 'tems',
    institutionId: null,
    hospitalId: 'braga',
    atualizadoNaFonte: null,
    recolhidoEm: '2026-12-21T00:00:00.000Z',
    servicos: [{
        urgencia: 'adultos',
        fila: 'primeira-observacao',
        temposSegundos: {
            vermelha: null,
            laranja: null,
            amarela: null,
            verde: null,
            azul: null
        },
        pessoasEmEspera: null
    }],
    estado: 'nao-validado'
}
```

O contrato é deliberadamente tolerante a campos ausentes. Não assumir que todas as filas expõem todas as cores nem que todos os hospitais partilham tempos.

## 4. Auditoria da fonte Live TEMS/SPMS

### 4.1 Serviço TEMS documentado pela SPMS

A documentação técnica RSE WebAPI v1.6.1 (10-12-2018) descreve:

- `GET https://servicos.min-saude.pt/pds/api/tems/institution`
- `GET https://servicos.min-saude.pt/pds/api/tems/standbyTime/{IdInstitution}`

O contrato de instituições documenta `Id`, `Name`, `Description`, `Longitude`, `Latitude`, `Address`, `Phone`, `Email`, `District`, `StandbyTimesUrl` e `ShareStandbyTime`.

O contrato de tempos documenta `LastUpdate`, `Emergency`, `Queue` e tempos por cor Manchester. A documentação indica autenticação Bearer nos exemplos. Não copiar tokens de documentação nem embutir credenciais no browser.

Fonte documental: https://www.spms.min-saude.pt/wp-content/uploads/2024/10/ET-RSE-WebAPI_v1.6.1.pdf

**Limitação:** documento de 2018, não prova disponibilidade atual, CORS, política de autenticação atual, limites ou frequência de atualização. O serviço não deve ser ativado até um teste autorizado confirmar o contrato e as condições de acesso.

### 4.2 Endpoints tempos.min-saude.pt indicados para auditoria

Foram identificados como candidatos, mas não foi possível confirmar publicamente o contrato atual nesta auditoria:

- `/api.php/institution`
- `/api.php/standbyTime`
- `/api.php/standbyTimeCTH`
- `/api.php/standbyTimeSIGLIC`

Estado: **não validados**. Antes de os usar, recolher respostas reais, status HTTP, cabeçalhos CORS/cache, formato, campos, autenticação e política de utilização. Não assumir que são equivalentes ao serviço TEMS documentado pela SPMS.

## 5. Inventário de correspondência dos 40 hospitais do jogo

Os IDs abaixo são chaves internas de jogo, estáveis e não devem ser substituídas por IDs de fornecedores. O inventário serve para construir o mapeamento; ainda não declara correspondências externas verificadas.

| ID interno | Hospital apresentado no jogo | Entidade interna | Estado da correspondência |
|---|---|---|---|
| `alto-minho` | Hospital de Santa Luzia (Viana do Castelo) | ULS Alto Minho | Por validar |
| `barcelos-esposende` | Hospital Santa Maria Maior (Barcelos) | ULS Barcelos/Esposende | Por validar |
| `braga` | Hospital de Braga | ULS Braga | Por validar |
| `alto-ave` | Hospital da Senhora da Oliveira (Guimarães) | ULS Alto Ave | Por validar |
| `medio-ave` | Hospital de Vila Nova de Famalicão | ULS Médio Ave | Por validar |
| `povoa-vila-conde` | Hospital da Póvoa de Varzim | ULS Póvoa de Varzim/Vila do Conde | Por validar |
| `matosinhos` | Hospital Pedro Hispano (Matosinhos) | ULS Matosinhos | Por validar |
| `sao-joao` | Hospital de São João (Porto) | ULS São João | Por validar |
| `santo-antonio` | Hospital de Santo António (Porto) | ULS Santo António | Por validar |
| `gaia-espinho` | Hospital de Vila Nova de Gaia | ULS Gaia/Espinho | Por validar |
| `tamega-sousa` | Hospital Padre Américo (Penafiel) | ULS Tâmega e Sousa | Por validar |
| `entre-douro-vouga` | Hospital de São Sebastião (Santa Maria da Feira) | ULS Entre Douro e Vouga | Por validar |
| `tras-os-montes` | Hospital de Vila Real | ULS Trás-os-Montes e Alto Douro | Por validar |
| `nordeste` | Hospital de Bragança | ULS Nordeste | Por validar |
| `aveiro` | Hospital Infante D. Pedro (Aveiro) | ULS Região de Aveiro | Por validar |
| `viseu` | Hospital de São Teotónio (Viseu) | ULS Viseu Dão-Lafões | Por validar |
| `guarda` | Hospital Sousa Martins (Guarda) | ULS Guarda | Por validar |
| `cova-beira` | Hospital Pêro da Covilhã | ULS Cova da Beira | Por validar |
| `castelo-branco` | Hospital Amato Lusitano (Castelo Branco) | ULS Castelo Branco | Por validar |
| `coimbra` | Hospitais da Universidade de Coimbra | ULS Coimbra | Por validar |
| `baixo-mondego` | Hospital Distrital da Figueira da Foz | ULS Baixo Mondego | Por validar |
| `leiria` | Hospital de Santo André (Leiria) | ULS Região de Leiria | Por validar |
| `oeste` | Hospital de Caldas da Rainha | ULS Oeste | Por validar |
| `medio-tejo` | Hospital de Abrantes | ULS Médio Tejo | Por validar |
| `leziria` | Hospital Distrital de Santarém | ULS Lezíria | Por validar |
| `estuario-tejo` | Hospital de Vila Franca de Xira | ULS Estuário do Tejo | Por validar |
| `loures-odivelas` | Hospital Beatriz Ângelo (Loures) | ULS Loures-Odivelas | Por validar |
| `amadora-sintra` | Hospital Fernando Fonseca (Amadora) | ULS Amadora/Sintra | Por validar |
| `santa-maria` | Hospital de Santa Maria (Lisboa) | ULS Santa Maria | Por validar |
| `sao-jose` | Hospital de São José (Lisboa) | ULS São José | Por validar |
| `lisboa-ocidental` | Hospital de São Francisco Xavier (Lisboa) | ULS Lisboa Ocidental | Por validar |
| `cascais` | Hospital de Cascais Dr. José de Almeida | PPP Lusíadas Saúde | Por validar |
| `almada-seixal` | Hospital Garcia de Orta (Almada) | ULS Almada-Seixal | Por validar |
| `arco-ribeirinho` | Hospital Nossa Senhora do Rosário (Barreiro) | ULS Arco Ribeirinho | Por validar |
| `arrabida` | Hospital de São Bernardo (Setúbal) | ULS Arrábida | Por validar |
| `alto-alentejo` | Hospital Dr. José Maria Grande (Portalegre) | ULS Alto Alentejo | Por validar |
| `alentejo-central` | Hospital do Espírito Santo (Évora) | ULS Alentejo Central | Por validar |
| `baixo-alentejo` | Hospital José Joaquim Fernandes (Beja) | ULS Baixo Alentejo | Por validar |
| `litoral-alentejano` | Hospital do Litoral Alentejano (Santiago do Cacém) | ULS Litoral Alentejano | Por validar |
| `algarve` | Hospital de Faro | ULS Algarve | Por validar |

### Candidatos observados diretamente na vista pública

A amostra pública consultada permite identificar alguns pares entidade/unidade que podem servir de teste inicial. São candidatos observados, não uma validação integral do inventário:

| ID interno | Entidade/unidade apresentada pela fonte | Confiança inicial |
|---|---|---|
| `braga` | `Hospital de Braga, E.P.E.` / `H. Braga` | Alta para a unidade; confirmar série histórica |
| `medio-ave` | `Centro Hospitalar do Médio Ave, E.P.E.` / `H. S. João Deus - Famalicão` | Alta para a unidade; entidade histórica |
| `nordeste` | `Centro Hospitalar do Nordeste - ULS do Nordeste, E.P.E.` / `U. H. Bragança` | Alta para a unidade; entidade histórica |
| `sao-joao` | `Centro Hospitalar Universitário de São João, E.P.E.` / `H. São João - Porto` | Alta para a unidade; entidade histórica |
| `matosinhos` | `Hospital Pedro Hispano - ULS Matosinhos, E.P.E.` / `H. Pedro Hispano` | Alta para a unidade |

A vista pública também demonstra porque não basta fazer join por nome da ULS: a entidade pode aparecer sob denominações anteriores à reorganização e cada unidade pode ter várias linhas de valências.

### Regras de matching

- Correspondência primária por `entidade_grupo_hospitalar` + `unidade_hospitalar` no dataset de valências.
- Correspondência histórica por `instituicao` + período nos datasets de atividade. Os nomes mudam com fusões e criação de ULS; manter aliases temporais, não apenas um nome atual.
- Coordenadas vêm do registo do estabelecimento, não da sede da ULS. Validar que as coordenadas correspondem à unidade selecionada.
- Quando o dataset de atividade só disponibiliza o agregado da entidade/ULS, marcar o nível como `entidade`, não atribuir esse total a um hospital físico sem o assinalar.
- Se uma ULS tiver várias unidades, mapear a unidade principal escolhida no jogo e registar explicitamente que a atividade histórica é agregada.
- Não usar fuzzy matching em runtime. A normalização de acentos, pontuação e espaços pode ajudar a gerar candidatos offline, mas cada correspondência final tem de ser aprovada e testada.
- Preservar os hospitais do jogo sem correspondência; o fallback é o perfil genérico, nunca remover o hospital.

## 6. Lacunas e critérios para fechar a Fase 1

| Tema | Estado | Critério de fecho |
|---|---|---|
| IDs e campos Manchester | Parcialmente confirmado por exemplo real | Extrair metadados e amostra atual, validar tipos e nulls |
| Campos de atividade por tipo | Rótulos confirmados; nomes técnicos pendentes | Consultar schema API e validar total |
| Campos de valências | Confirmados na vista de esquema | Exportar registos e deduplicar por estabelecimento/serviço |
| Cobertura temporal e mudanças de entidades | Pendente | Analisar primeira/última data por instituição e aliases |
| Mapeamento dos 40 hospitais | Inventário criado; correspondências pendentes | Relatório automático de candidatos + aprovação manual |
| TEMS/SPMS Live | Contrato documental antigo; acesso atual não validado | Teste autorizado de autenticação, CORS, resposta e atualização |
| `tempos.min-saude.pt/api.php` | Não validado | Capturar contrato atual e confirmar termos de uso |

A Fase 1 só fica concluída quando existir uma amostra versionada de cada dataset prioritário, o esquema real estiver coberto por testes e cada hospital tiver correspondência explícita ou estado `sem-correspondencia`. Não avançar para calibração numérica antes desse ponto.

## 7. Próxima fase

Fase 2: criar importador Node.js para os três datasets prioritários, guardar snapshots em `data/sns/`, gerar relatório de cobertura/matching e testar o normalizador com respostas reais. O cliente Live fica isolado e desativado por omissão até o contrato TEMS ser validado.
