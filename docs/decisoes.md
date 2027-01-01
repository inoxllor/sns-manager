# Decisões de design já tomadas

Lista curta para não voltar a discutir. Acrescentar uma linha por decisão nova, com a data.

- 2026-12-20: Sem build, sem frameworks, sem módulos ES. O jogo tem de abrir com duplo clique em
  `sns-manager.html` (em `file://` os módulos ES não funcionam).
- 2026-12-20: Código dividido em `js/` (lógica) e `data/` (conteúdo editável sem tocar na lógica).
- 2026-12-20: O motor (`js/regras.js`, `js/simulacao.js`) não usa o DOM, para ser testado no Node.
- 2026-12-20: Aleatoriedade do jogo por `aleatorio()` com semente opcional. No browser, sem semente,
  usa `Math.random`. O mapa animado usa `Math.random` à parte por ser só visual.
- 2026-12-20: Testes com `node:test` (sem dependências). Formatação e lint com Biome
  (4 espaços, aspas simples, linhas até 140 colunas).
- 2026-12-20: Um passo de simulação = 15 minutos; turno de 12 h (48 passos) mais prorrogação
  até Reanimação e Laranja ficarem vazias.
- 2026-12-20: Lacunas conhecidas: `labFast` e `rxDigital` não têm uso; a liga é estática. (Fadiga, experiência,
  especialidade e farmácia ficaram resolvidas na fase 1.)
- 2026-12-20: Publicado no GitHub Pages pelo GitHub Actions (job `publicar` em `ci.yml`), só em `main` e
  depois dos testes. O site leva só os ficheiros do jogo; `index.html` redireciona para `sns-manager.html`.
- 2026-12-20: Fase 1 (decisões com efeito). Fadiga sobe 1/passo (rotativo 0,6 com -10% de ritmo; intensivo 1,6
  com +15%), quem está sem sector descansa e todos recuperam 50 entre turnos; acima de 50% o rendimento cai até metade.
  Rendimento de cada profissional = experiência × especialidade (afinidade em `data/pessoal.js`) × fadiga; a qualidade
  da equipa também reduz os erros clínicos (eventos adversos: reputação e custo). Turnos pares de dia (08h), ímpares de
  noite (20h), com afluência por hora. A farmácia gasta stock por doente. Tempos médios por cor pela lei de Little
  (minutos acumulados ÷ saídas), sem seguir doentes individuais. Mercado renova-se no fecho do turno. Gravação
  automática só no fim do turno (estado consistente). Números em `js/config.js`.
- 2026-12-20: Fase 2 (gabinete do diretor): assuntos com escolhas em `data/assuntos.js` chegam no fecho do turno; sem
  decisão até ao prazo aplica-se a opção por omissão. Os efeitos temporários são `state.modificadores`
  (afluência, ritmo, fadiga, salários, receita), lidos pelo motor com `modificador(tipo, sector)`.
- 2026-12-20: Fase 3 (escalas), RG escolheu "margem pequena": sem gestão o lucro fica perto de zero. Salário pago por
  turno de serviço; folga e baixa não se pagam. Quem trabalhou recupera 70% da fadiga entre turnos (folga: 100%).
  Mais de 9 turnos de serviço em 14 = horas extra a 150%. Fadiga acima de 75 no fim do turno dá risco de baixa.
  Tarefeiros por um turno, caros. Custos de funcionamento: €15 500 fixos + €60 por doente (`ECONOMIA`).
- 2026-12-20: Fase 1 (planta), RG escolheu juntar a planta ao mapa tático animado numa só vista. As salas mostram
  dados e alertas de `estadoOperacional()` (motor, com testes), abrem um painel com as ações de `gestao.js` e aceitam
  profissionais arrastados. Folgas e baixas saem do mapa. Obras `labFast`/`rxDigital` (`OBRAS` em `config.js`) somam
  ao `fatorMCDT`. A animação usa `transform`, para fora do separador e respeita "reduzir movimento".
- 2026-12-21: PR A da SNS Manager 2.0 mantém `estadoOperacional()` como contrato único entre motor e planta.
  A planta apresenta valores agregados do motor (ocupação, capacidade, equipa, fadiga, ritmo e alertas);
  os marcadores animados são apenas representação visual e não constituem registos clínicos individuais.
  O contrato é verificado em `tests/planta.test.js`, incluindo consistência dos sectores e ausência de mutações.
- 2026-12-21: Clareza (análise por perfis de jogador, 1.º PR). Barra "Gargalo" sob o cabeçalho com o sector de maior
  carga (`gargaloDominante()` em `js/regras.js`: ocupação, tempo face à meta, fila da triagem, fadiga, falta de equipa;
  `GARGALO` em `config.js`) e minutos até a sala encher (conta `state.turno.entradas`). Relatório de fecho de turno em
  janela (receitas, custos, comparação com o turno anterior por `compararComTurnoAnterior()`), desligável. O separador
  Testes fica escondido: aparece com `?testes` na morada ou pelo botão na Ajuda. Snapshot JSON exportável/importável
  (`snapshotJogo`/`lerSnapshot`). Sem efeito no equilíbrio (simulação igual antes e depois).
- 2026-12-21: Cadeia de internamento (boarding). Quem fica internado a partir de Laranjas, Amarelos ou Verdes espera
  cama na própria sala, a ocupar maca (`state.internamento.aguardam`); a Reanimação segue para a UCI. As vagas libertam-se
  por hora (`INTERNAMENTO.vagasPorHora`, pico 11h–19h, oferta ≈ 1,5 × procura) e com a obra UICD (`OBRAS.uicd`, painel
  das salas no mapa). Tempo de sala = da entrada até sair da sala (inclui a espera por cama); `tempos.cama` mede só a
  espera por cama. Laranjas à espera de cama não seguram a prorrogação. Custo de €8 por hora de espera
  (`ECONOMIA.custoHoraCama`) para o saldo sem gestão ficar igual (5 sementes × 42 turnos: €852 → €869 por turno);
  turnos eficazes descem de 57% para 41% sem gestão (Laranjas mais lentos à noite).
- 2026-12-21: Presets de escala (`PRESETS_ESCALA` em `config.js`: Manhã reforçada, Noite económica, Pico invernal; até
  `PRESETS_MAX` guardados pelo jogador em `state.presetsEscala`). Aplicam-se só entre turnos; quem está de baixa fica de
  baixa e quem entrou depois de guardado fica de serviço. Risco de baixa previsto (`riscoBaixaPrevisto()`, fadiga
  projetada para o fim do turno com a regra de `fecharEscalaDoTurno`) no separador de escalas e aviso único uma hora
  antes do fim do turno. Sem efeito na simulação sem gestão.
- 2026-12-21: Cenários oficiais (`data/cenarios.js`, `js/cenarios.js`): gripe sazonal, acidente rodoviário, auditoria
  da tutela e greve médica. Escolhem-se no menu; começam um jogo do zero com semente fixa e modificadores durante o
  cenário (`origem: 'cenario'`); surtos entram num turno e minuto marcados. No fim: pontuação (`CENARIO_PONTOS` em
  `config.js`, pesos por cenário) e recordes no `localStorage` (`sns_recordes`, 5 por cenário), fora do jogo gravado.
  Depois o jogo continua em carreira livre. "Novo jogo" passa a recomeçar do zero se já se jogou algum turno.
  Limitação: a semente não é gravada, por isso um cenário carregado a meio deixa de ser reprodutível.
- 2026-12-21: Dados reais do SNS (`docs/integracao-dados-sns.md`) entram só como calibração histórica offline:
  ferramenta Node em `tools/` lê a Transparência SNS e grava snapshots versionados em `data/sns/`; o jogo lê esses
  ficheiros e continua sem rede. O modo Live (tempos de espera em tempo real) fica adiado: o jogo é estático
  (`file://` e Pages), não pode guardar chaves de API e a fonte TEMS não está validada. Qualquer mudança de
  afluência por dados reais mostra `npm run simular` antes e depois.
- 2026-12-21: Risco clínico (pedido do RG: "podem haver mortes nos verdes e nos amarelos, mas mais raras"). Em cada
  passo, a espera prevista de cada sala (doentes em tratamento ÷ ritmo) e da fila por triar (÷ capacidade de triagem)
  compara-se com `TEMPO_META`; acima da meta cada doente corre um risco = base da cor × excesso (`RISCO_CLINICO` em
  `config.js`; Reanimação > Laranja > Amarelo > Verde). Só se sorteia com excesso, para não mudar a sequência aleatória
  quando tudo corre bem. As mortes usam o contador existente (`criticosPerdidos`: multa, reputação, liga, turno
  eficaz); a regra da Reanimação sem médico mantém-se. Sem gestão (5 sementes × 42 turnos): 0,21 mortes por turno.
- 2026-12-21: Escalas semanais (pedido do RG). Semana = 14 turnos de jogo (dia 0 = segunda). Médicos e técnicos fazem
  turnos de 12 h (D 08–20, N 20–08); enfermeiros e auxiliares de 8 h (M 08–16, T 16–24, N 00–08, a noite pertence
  ao dia anterior). Cada profissional tem um sector habitual e `p.semana` (7 códigos, '' = folga) que se repete;
  `pessoalDoSector` só conta quem está no turno nessa hora. Salário à hora (salário de 12 h ÷ 12), horas acima de
  40 por semana a 150%, máximo 48 h e 11 h de descanso nas mudanças manuais; a prorrogação não conta horas pagas.
  O jogo começa com a escala feita para a equipa inicial (8 pessoas, ~23 h por turno de jogo de 72 h de sector).
  Buracos: tarefeiros automáticos (escolha do RG, `state.tarefeirosAuto`, desligável), um por sector, só nas horas
  sem ninguém. Sem gestão o jogo perde ~€3 000 por turno; contratar até ao mínimo de 28 pessoas põe-no perto de zero
  com menos mortes. A calibração do mercado e do equilíbrio fica para um PR próprio.
- 2026-12-21: Equilíbrio das escalas semanais. `financiamentoBase` 1500 → 3000, tarefeiro médico €840 → €720 por
  12 h (€60/h), mercado com até 14 candidatos e 3 novos por turno. 5 sementes × 42 turnos: sem contratar −€1 188 por
  turno e ~1 morte por turno (triagem entope com um enfermeiro por hora); a contratar até 28 pessoas +€1 556 por
  turno (antes do custo de recrutamento, ~€730 por turno nos primeiros 42) e 0,26 mortes. A fadiga quase não pesa
  com turnos espaçados (média ~9%); ligar a fadiga à semana fica para decisão futura.
- 2026-12-21: Fadiga com as escalas semanais (RG: "Optimiza"). O descanso conta-se hora a hora fora do turno
  (`FADIGA.recuperacaoSemSector` 0,35 por passo: 12 h de folga tiram 17; um turno de 12 h dá 48) e já não há
  recuperação entre turnos (só a baixa repõe tudo). A escala gerada (≤ 40 h, espaçada) fica abaixo do limiar de
  baixa (máx. ~58); semanas densas de 48 h ou o sprint intensivo chegam a 100 e dão baixas. 5 sementes × 42 turnos:
  fadiga média 9 → 21; sem gestão −€1 188 → −€1 453 por turno; a contratar até 28 +€1 556 → +€1 710.
- 2026-12-21: Atributos dos profissionais (ideia 1 dos jogos de gestão de futebol, RG aprovou). Cada profissional tem
  técnica, rapidez, trabalho em equipa e resistência de 1 a 20 e um potencial (soma máxima). A referência 12 rende 1.0:
  técnica multiplica a qualidade (ritmo e erros), rapidez o rendimento, a média de equipa o ritmo do sector (com 2 ou mais
  pessoas) e a resistência a fadiga ganha em serviço (`ATRIBUTOS` em `config.js`, `js/profissionais.js`). Quem não tem
  atributos (candidatos gerados, jogos antigos) recebe-os da experiência, do papel e de um hash do id, sem gastar
  `aleatorio()`; tarefeiros ficam na referência. A cada 60 h de serviço ganha-se 1 ponto no atributo mais fraco, até ao
  potencial, e 1 de experiência. Formação paga (+1, uma vez por semana). Ficha em janela ao clicar num profissional.
  Equilíbrio (5 sementes × 42 turnos): sem gestão −€1 517 → −€1 502 por turno; a contratar até 28 pessoas +€1 549 → +€1 552.
- 2026-12-21: Moral e conversas individuais (ideia 2). Moral 0–100 por profissional (`MORAL` em `config.js`,
  `js/moral.js`): em cada fecho aproxima-se de um alvo (base + feitio fixo pelo hash do id + reputação − cansaço − horas
  extra − mortes − salário abaixo do valor de mercado da experiência). Rendimento × (1 + (moral − 70) × 0,002). Abaixo de 55
  faz um pedido (aumento, menos horas ou mudança de sector, textos em `data/pessoal.js`) com 4 turnos para responder:
  aceitar (+25), conversar (sorteio: +10 ou −6) ou recusar (−12; sem resposta conta como recusa). Três fechos seguidos
  abaixo de 20 = demite-se e vai para o privado. Elogio uma vez por semana (+6). Pedidos no gabinete e na ficha.
  Equilíbrio (10 sementes × 42 turnos): sem gestão −€1 558 → −€1 481; a contratar até 28 +€1 530 → +€1 651
  (inclui a evolução dos atributos). Sem gestão: 6 a 8 pedidos em 42 turnos e nenhuma demissão.
- 2026-12-21: Olheiros e negociação (ideia 3). Os atributos dos candidatos vêem-se num intervalo de ± 2 a 3 pontos
  (hash do id) até se pagar €400 a um recrutador, que revela os valores e o potencial (`OLHEIROS`). Contratar é propor
  salário e contrato (`NEGOCIACAO`, `js/mercado.js`): 4 semanas pede +10%, 12 semanas o salário base, sem termo −5%.
  Abaixo do pedido a hipótese de aceitar cai até 0 a 15% de desconto (menos com ULS rivais interessadas, mais com
  reputação acima de 80); à 3.ª recusa o candidato desiste. Até 2 ULS da liga disputam os melhores candidatos (hash) e
  cada uma aumenta 50% a probabilidade de saírem do mercado. Contrato a termo: no fim renova 12 semanas ao valor de
  mercado se a moral ≥ 50, senão a pessoa sai. Sem gestão o saldo muda só por o mercado gastar números aleatórios de
  outra forma (20 sementes × 42 turnos: −€1 421 → −€1 596, ruído da sequência; a contratar +€1 452 → +€1 387).
- 2026-12-21: Internato médico (ideia 4, camadas jovens). A cada semana um concurso coloca 2 internos de especialidade
  (`INTERNATO` em `config.js`, `js/internos.js`, gerados pelo hash do id sem gastar `aleatorio()`): médicos de €150–190
  por turno, atributos à volta de 8 e 14 a 22 pontos de potencial. Aceitar custa €500. Evoluem ao dobro (60 h = 2 pontos,
  +3 de experiência por ponto), formação a metade do preço; sem um especialista no mesmo sector nessa hora rendem 70%.
  Ao fim de 8 semanas passam a especialistas ao valor de mercado (moral ≥ 50) ou vão para outro hospital. Os internos têm
  ids próprios (a partir de 100 000), por isso sem gestão e a contratar a simulação fica igual.
- 2026-12-21: Imprensa e reputação pública (ideia 6). No fecho de cada turno sai no máximo uma notícia, a mais
  importante por regras fixas (sem `aleatorio()`): 3+ mortes, Laranjas acima de 1,5 × a meta, saídas de profissionais,
  1.º lugar no mês, ou turno eficaz com todos os tempos na meta; a mesma não se repete antes de 6 turnos (`IMPRENSA`,
  textos em `data/imprensa.js`, motor `js/imprensa.js`). Má: reputação −1 e afluência −3% por 2 turnos; boa: +1 e +3%.
  Uma notícia má abre uma conferência de imprensa (2 turnos): 3 respostas com efeitos na reputação, na confiança da
  tutela e na moral da equipa; sem resposta, "recusou comentar" (reputação −2, tutela −1). Equilíbrio (20 sementes ×
  42 turnos): sem gestão −€1 596 → −€1 362; a contratar até 28 +€1 387 → +€1 312.

- 2026-12-21: Fase 3 (desbloqueios progressivos): gestão da moral aos 3 turnos consecutivos sem mortes na Reanimação, olheiros aos 5, internato aos 8 e imprensa aos 10. Uma morte na Reanimação reinicia a sequência; desbloqueios já conquistados são permanentes. A moral base continua a afetar o rendimento desde o início, mas pedidos e conversas só aparecem após desbloquear a gestão da moral. A Liga e os objetivos da tutela mantêm-se ativos desde o início.

- 2026-12-21: Fase 4 (turno vs. meta-gestão): durante o turno, Gabinete, Recrutamento e Liderança/escala ficam indisponíveis; mapa táctico, urgência, alocação e indicadores continuam acessíveis. Ao iniciar o turno, se o jogador estiver numa área de meta-gestão, é encaminhado para o mapa. A consola regista uma vez por turno a causa de alta por sala, decisão de internamento/espera de cama e transferência para UCI; mortes já indicam a causa clínica.

- 2026-12-21: Fase 5 (temas operacionais): reforçada a identidade tipográfica Retro em todos os títulos; o tema Hospital passa a ter uma folha de impressão/partilha que remove navegação e controlos e limpa fundos/sombras. O selector apresenta uma descrição do uso recomendado de cada tema. Sala de Comando mantém a leitura nocturna e os restantes temas mantêm as suas paletas próprias.

- 2026-12-21: Fase 6 (qualidade de experiência): o teste Playwright de browser passa a validar menu/novo jogo, sincronização de temas, bloqueio da meta-gestão durante o turno, acesso ao mapa, fecho do turno, impressão Hospital, navegação entre separadores, gravação/carregamento após reload e largura em mobile. Acrescentados testes do contrato de persistência do temporizador e da retoma de turno. O Playwright permanece uma dependência opcional local, separada do CI leve.

- 2026-12-21: Fase 6.1 (browser na CI): a pipeline passa a instalar Playwright/Chromium num job separado e a executar um turno completo em browser real. O job depende dos testes unitários e não altera as dependências fixas nem o package-lock do jogo.

- 2026-12-21: Fase 7 (auditoria dos sistemas clínicos): fadiga, recuperação por passo fora de serviço, especialidades, consumo de stock e penalização por esgotamento já estavam implementados no motor. `labFast` e `rxDigital` também já contribuíam para `fatorMCDT`, que altera o ritmo de atendimento; as descrições comerciais exageravam o efeito (não reduziam o tempo para metade nem garantiam relatório imediato). Corrigidas para os bónus reais e acrescentada cobertura de regressão para os seis contratos.

- 2026-12-21: Fase 8A (circuito MCDT): pedidos agregados por prioridade Manchester entram numa fila, ocupam capacidade técnica e suspendem temporariamente o tratamento até ao resultado. Laboratório rápido e Radiologia digital aceleram os respectivos exames; resultados reduzem o risco de erro no episódio tratado. O modelo mantém doentes agregados por sala, sem inventar identidade ou diagnóstico individual.
- 2026-12-21: Fase 8B (atrasos MCDT): cada pedido acumula passos de espera na fila e em processamento. Aos 60 minutos gera um alerta operacional único com tipo de exame e sala; o alerta não altera probabilidades clínicas nem o equilíbrio. Pedidos em curso e em fila mantêm a idade ao gravar/carregar a partida.

- 2026-12-22: Fase 8C (efeitos clínicos MCDT): os resultados passam a manter o tipo de exame por sala. Análises reduzem mais o risco de erro no atendimento (multiplicador 0,65); imagiologia reduz esse risco de forma moderada (0,85) e acrescenta 0,1 ao ritmo por resultado disponível. Cada resultado é consumido uma única vez. Saves antigos convertem a contagem genérica para resultados laboratoriais, sem perder resultados. Os doentes continuam agregados por sala.

- 2026-12-22: Fase 8D (orientação operacional MCDT): o mapa táctico passa a mostrar, por sala, os resultados de análises e imagiologia disponíveis e explica que são aplicados automaticamente nos próximos atendimentos. No painel MCDT, a distribuição por sala fica visível para perceber onde estão os resultados. Não são sugeridos diagnósticos nem tratamentos individuais e não há alterações ao motor clínico.

- 2026-12-22: Fase 8E (impacto MCDT nos relatórios): o relatório de fecho guarda um retrato do circuito no momento do fecho — pedidos em fila/em processamento, pedidos com alerta, maior espera, exames concluídos acumulados e resultados disponíveis por tipo. O texto esclarece que atraso operacional não equivale automaticamente a dano clínico. Sem alterar o motor nem as probabilidades.

- 2026-12-22: Fase 9 (acontecimentos operacionais): os eventos existentes passam a dar informação operacional útil sem acrescentar novas avaliações aleatórias. O acidente múltiplo contabiliza explicitamente as quatro chegadas e as entradas por sala; a inspeção IGAS inclui um retrato de pedidos MCDT em atraso e stock da farmácia. Assim preserva-se a sequência RNG da simulação e evitam-se alterações artificiais ao equilíbrio. Testes determinísticos cobrem os contadores e a informação apresentada.

- 2026-12-22: Fase 11A (identidade visual da planta): reforçada a leitura arquitectónica do mapa com pavimento discreto, salas diferenciadas por função, hierarquia de sinalética, estados de aviso/lotação e representação geométrica distinta dos doentes por prioridade. As três famílias visuais (Comando, Hospital e Retro) mantêm adaptações próprias. Sem alterações ao modelo agregado, motor clínico, RNG ou persistência; movimento reduzido mantém apresentação estática.

- 2026-12-22: Fase 11B (pictogramas e estados operacionais): profissionais passam a ter símbolos por função (médico, enfermagem, técnico e auxiliar), mantendo a cor como reforço e não como único código. Doentes agregados assinalam visualmente espera por intervenção, triagem, Reanimação, MCDT e alta. A legenda usa as mesmas formas; os profissionais expõem função e fadiga em texto acessível. Sem identidades individuais nem alterações ao motor, RNG ou persistência; a espera animada respeita movimento reduzido.

- 2026-12-22: Fase 11C (feedback operacional do mapa): chegadas, transições entre salas, intervenção da equipa e actividade da sala recebem sinais visuais breves. O feedback é apenas de apresentação, não altera estados clínicos, tempos, probabilidades, RNG ou persistência. Todas as animações novas são desactivadas quando o utilizador activa movimento reduzido.

- 2026-12-22: Mitigação automática do Biome na CI: quando o check falha, o runner executa `biome check --write .` (correcções seguras), gera um patch binário e publica-o como artefacto `biome-fix-patch` durante 7 dias. O check original mantém-se falhado para impedir que código não commitado seja integrado; o patch tem de ser aplicado no branch, seguido de nova CI. Se não houver alterações automáticas, a causa exige correcção manual. O comando local equivalente fica disponível como `npm run biome:fix`.

- 2026-12-22: Fase 11D (sinalética das salas): os nomes das nove zonas deixam de depender de emojis e passam a usar pictogramas tipográficos consistentes, com formas distintas e nome textual sempre visível. A sinalética adapta-se aos temas Hospital e Retro e reduz a dimensão em mobile. Os símbolos são decorativos; os nomes continuam disponíveis para leitura e acessibilidade. Sem alterações ao motor, simulação, RNG ou persistência.

- 2026-12-22: Fase 11E (auditoria visual e acessibilidade operacional): os botões das salas expõem também o estado seleccionado através de `aria-pressed`; a descrição acessível agrega ocupação/capacidade, dimensão da equipa, fadiga média, alertas e, no MCDT, exames em fila e em curso. A informação visual e a descrição usam os mesmos dados operacionais, sem alterar regras clínicas, estado, RNG ou persistência.

- 2026-12-23: Fase 12A (revisão técnica independente): Gemini revê o diff completo de cada PR depois
  das validações Node/Biome/simulação e Chromium. Analisa arquitectura, contratos entre módulos,
  persistência/defaults, compatibilidade com saves antigos, segurança, aleatoriedade e equilíbrio.
  Cada achado exige evidência, ficheiro/linha, gravidade, impacto e correção mínima. O parecer é consultivo;
  os gates determinísticos continuam a decidir se a PR pode integrar.

- 2026-12-23: Fase 12C (auditoria visual): o Playwright guarda capturas reais do menu, mapa, relatório,
  temas Comando/Retro/Hospital, jogo carregado e mobile; a CI publica-as como artefacto de curta duração.
  Um workflow separado envia cada PNG ao Gemini Vision e regista observações com gravidade, evidência,
  impacto e melhoria mínima. A auditoria é consultiva, não altera código nem interfere com os gates.

- 2026-12-23: Mitigação da Fase 12C: as imagens são codificadas em ficheiro temporário e lidas por
  `jq --rawfile`, evitando exceder o limite de argumentos do sistema com capturas PNG grandes.
  A API recebe o mesmo conteúdo multimodal; os bytes não são escritos no log nem no resumo da execução.

- 2026-12-23: Segunda mitigação da Fase 12C: o JSON multimodal completo também é escrito num ficheiro
  temporário e enviado com `curl --data-binary @ficheiro`, evitando o limite de argumentos no processo
  HTTP. A auditoria só termina com sucesso quando todas as capturas recebem uma resposta analisável.

- 2026-12-23: Fase 12D (auditoria de equilíbrio por épocas): cada PR com alterações ao motor/dados compara
  base e PR em épocas completas de 56 turnos, três sementes e duas políticas (sem gestão/escala automática).
  Mede saldo, mortalidade, erros, espera Laranja, eficácia, Liga, MCDT, objetivos da tutela, confiança,
  despedimento e dimensão final da equipa. Só declara uma estratégia dominante se não for pior nos indicadores
  clínicos e operacionais comparados; regressões acima dos limiares bloqueiam a integração. A auditoria não
  corrige automaticamente parâmetros clínicos ou económicos.

- 2026-12-23: Mitigação adicional da auditoria visual: as capturas passam a JPEG com qualidade 60 e
  são enviadas apenas cinco vistas representativas (Comando/mapa, Retro, Hospital e mobile). O Gemini Lite
  é tentado primeiro e cada pedido tem timeout de ligação/execução limitado, reduzindo payload e latência.

- 2026-12-23: Ajuste da Fase 12C: a contagem de capturas é feita depois do filtro das cinco vistas,
  evitando contar ficheiros intencionalmente ignorados. Erros HTTP/modelo passam a surgir também nos logs
  da execução, para distinguir indisponibilidade, quota e payload inválido.

- 2026-12-23: Fallback adicional da auditoria visual: quando Gemini devolve 503 por procura elevada,
  tenta também o modelo `gemini-3.8-flash`. Uma falha isolada de imagem passa a produzir relatório parcial
  explícito, sem apagar os resultados das outras capturas; a execução só falha se nenhuma imagem for analisada.

- 2026-12-23: A auditoria visual deixa de depender do evento `workflow_run`, que por vezes era
  disparado para execuções de PR e ficava ignorado. Passa a arrancar em `push` para `main`, localizar
  a execução CI do mesmo SHA e aguardar pela conclusão verde antes de descarregar as capturas.

- 2026-12-23: Fase 12B (diagnóstico de CI por Supervisor IA) cancelada por decisão do RG. O workflow autónomo e os testes exclusivos foram removidos; a CI determinística mantém Biome, Node, simulação e Chromium, e a revisão técnica Gemini continua no último job da própria CI.

- 2026-12-24: Experiência, fase 1 (planta). A planta passou a secção da Urgência ao vivo no PR 104, mas o mapa continuava
  a exigir o antigo separador `tab-tactical` ativo: ficava vazio num jogo novo ou carregado, sem marcadores nem contagens,
  e abrir "tactical", "alocacao" ou "lideranca" apagava o ecrã. `mapaVisivel()` é agora a única condição, `garantirPlanta()`
  repõe as nove salas sempre que faltem e `reiniciarMapa()` limpa os marcadores ao trocar de jogo. As secções integradas
  abrem o separador que as contém (`SECCOES_INTEGRADAS`). Uma gravação danificada avisa e não altera o jogo aberto.
  Mudar de tema deixou de apagar as preferências de acessibilidade. Sem alterações ao motor.

- 2026-12-24: Experiência, fase 2 (controlos do turno). Um só botão (`#btn-turno`) inicia, pausa e retoma, com texto e
  indicador de estado (`faseDoTurno()`: parado, em curso, em pausa, prorrogação); a barra de espaço faz o mesmo fora dos
  controlos. Saem os botões Play, Pausa e "Iniciar turno de 12 horas" que se repetiam. Só `arrancarTemporizador()` e
  `pararTemporizador()` mexem no temporizador, por isso nunca há dois. Ajuda, Preferências e Menu param o turno e só
  retomam o que elas próprias pararam: a pausa inteligente já não desaparece ao fechar a ajuda. Um turno gravado em pausa
  volta em pausa. O check obrigatório `testes` passou a exigir também o Chromium (antes um PR podia entrar com ele vermelho).

- 2026-12-24: Carreira do diretor (ideia 7). Prestígio 0–100 (`CARREIRA` em `config.js`, motor `js/carreira.js`, ecrã
  no Gabinete em `js/carreira-ui.js`): +4 por objetivo da tutela cumprido, −3 por falhado, +5 por prémio e −15 por
  despedimento. Prémios no fim da época (`PREMIOS_CARREIRA` em `data/tutela.js`): época perfeita, melhor urgência da região
  (lugar médio ≤ 1,5) e urgência segura (≤ 0,1 mortes por turno). Com 4+ objetivos cumpridos chegam 2 propostas de
  hospitais da dimensão acima; despedido, propostas da mesma dimensão ou abaixo (escolha pelo hash, sem `aleatorio()`),
  válidas até ao fim da época seguinte. Aceitar recomeça noutro hospital (equipa nova com os lugares de `STAFF_INICIAL`,
  liga, tutela, contas pela dimensão: €500 000 / €700 000 / €900 000), mantendo o diretor, as preferências e a carreira;
  a confiança inicial da tutela sobe com o prestígio. Sem efeito na simulação de um hospital (sementes iguais à main).

- 2026-12-24: Experiência, fase 3 (ecrãs pequenos, até 820 px). As quatro áreas e "Mais" passam para uma barra em baixo; o
  menu lateral abre como folha em "Mais". O cabeçalho fica fixo com relógio, controlo do turno e quatro indicadores (menos
  de 150 px). A Urgência ao vivo mostra uma vista de cada vez (Resumo, Mapa, Equipa, Recursos: `js/mobile.js`) em vez de
  uma página de 7 000 px; nada foi retirado. Com o mapa abaixo de 780 px a planta usa duas colunas (`PLANTA_ESTREITA`) e
  as mesmas nove salas. O painel da sala abre por cima da barra e fecha com um botão. As áreas fechadas durante o turno
  continuam a reagir ao toque para explicar porquê. Percurso `tools/browser/mobile.js` em seis ecrãs: sem scroll
  horizontal, alvos de 40 px ou mais, letra de 10,5 px ou mais.

- 2026-12-24: Experiência, fase 4 (alertas com ação). `alertasOperacionais()` (`js/alertas.js`, motor sem DOM) substitui as
  listas de avisos da interface: um alerta por sector (a causa principal no título, as outras no detalhe), mais camas,
  exames, fadiga, baixas e farmácia. Três níveis: aviso, grave e crítico (só Reanimação sem médico ou cheia e triagem ao
  dobro do limiar). Cada um traz a ação que abre a sala, a ficha, a escala ou o mercado, e sugere quem pode reforçar sem
  desfalcar a Reanimação; nada é executado sem o jogador. Cada alerta notifica uma vez por turno e outra se piorar
  (`state.turno.alertasVistos`). A farmácia volta a poder ser reabastecida durante o turno, a partir do alerta: a mudança
  de separadores do PR 104 tinha-a fechado na Contratação, que não abre em turno. Ficha e relatório param o turno enquanto
  estão abertos. Números em `ALERTAS` (`js/config.js`). Simulação igual antes e depois.

- 2026-12-24: Experiência, fase 5 (relatórios). O relatório do turno passa a ter quatro camadas: resumo sempre à vista
  (resultado, segurança dos doentes, gargalo, contas, eficiência, metas) e, a pedido, desempenho clínico, gestão e análise
  detalhada (`js/relatorio-ui.js`). `medirTurno()` (`js/relatorio.js`, motor sem DOM) conta em cada passo a ocupação, a
  equipa, a fadiga e as esperas por cama e por exame, e atribui altas, internamentos, mortes e eventos ao sector; não
  sorteia nem altera nada (simulação igual). As causas do gargalo só aparecem quando os dados as mostram e dizem se são
  medidas ou prováveis; os tempos médios são uma estimativa (lei de Little). A comparação com o turno anterior saiu, porque
  punha o dia contra a noite: compara-se com a média dos últimos 2 a 4 turnos à mesma hora e no mesmo cenário, com 5 saídas
  ou mais por fila. As tendências usam 6 turnos contra os 6 anteriores. Números em `RELATORIO` (`js/config.js`).

- 2026-12-24: Polimento da interface (pedido do RG). No computador o mapa passa para o primeiro ecrã, logo abaixo das quatro
  salas, e o painel da sala abre ao lado, fixo, sem encolher a planta. Clicar em qualquer ponto do cartão de uma sala abre-a.
  Saem as repetições: segundo relógio, segunda barra de progresso e tira de fluxo por cima do mapa. A planta larga usa a
  largura toda e começa nos 700 px. O menu inicial tem uma capa em pixel art (`js/capa.js`) e as ações sempre à vista; com um
  jogo gravado, "Continuar" é a principal. O registo usa a hora do jogo e guarda 300 linhas. O saldo, a reputação e a Liga
  mostram quanto mudaram; o que muda atrás de uma janela só aparece ao fechá-la. O relatório limpa os avisos que lhe tapavam
  os botões. Os cartões da equipa atualizam-se no lugar, para não perderem o clique. Movimento reduzido desliga as animações
  novas. Sem alterações ao motor. Percurso `tools/browser/polimento.js`.

- 2026-12-24: Experiência, fase 6 (objetivos, desafios e progressão). A Liga, a tutela, a reputação, a carreira e os
  desbloqueios já cobrem a época; faltava o curto prazo. Em cada turno há três objetivos (Laranjas, escoamento e um de
  saldo, erros ou fadiga), com a meta um pouco melhor do que o habitual do hospital à mesma hora e limites em `DESAFIOS`
  (`js/config.js`). O jogador escolhe um: +3 pontos se cumprir, −1 se falhar o que escolheu; sem escolha conta o primeiro,
  sem perda. Desafios por turnos seguidos (`data/desafios.js`), em bronze, prata e ouro. Os pontos dão quatro níveis de
  reconhecimento do hospital, que abrem desafios novos e +3 de confiança da tutela cada; um nível não se perde. Não há
  prémios em dinheiro nem em reputação. Um turno com mais chegadas do que o máximo previsto, ou com 5 acidentes ou mais, é
  excecional: falhar não quebra sequências nem tira pontos. Medido em 8 sementes × 56 turnos: sem gestão cumprem-se 38% a
  70% dos objetivos e chega-se ao nível 2; com a farmácia sempre reabastecida, 41% a 84% e o nível 3. Simulação e
  auditoria de épocas iguais antes e depois. Mudar de hospital recomeça o reconhecimento (é do hospital).

- 2026-12-24: Experiência, fase 7 (validação). Doze perfis simulados em `tools/browser/perfis.js` passam a correr na CI, com
  medições de contraste, nomes e foco (`tools/browser/acessibilidade.js`). São guiões automáticos, não pessoas: o que
  provam e o que não provam está em `docs/validacao-experiencia.md`. Todas as janelas prendem o Tab e fecham com Escape
  (`gerirTecladoJanela()`), o foco volta à página ao fechar, e o avatar escolhe-se com as setas. No máximo três
  notificações ao mesmo tempo. A auditoria visual do Gemini passa a escrever o relatório também no registo do job e a
  ver o relatório do turno e os objetivos.

- 2026-12-24: Alertas entre turnos. Em vez de um alerta "Grave: sem médico" por sala, há um só alerta sobre o próximo turno
  (`alertaEscala()`), com os sectores, as horas sem ninguém e o custo dos tarefeiros. É aviso com os tarefeiros automáticos
  ligados, porque o turno fica coberto, e grave com eles desligados. Passa a contar também os buracos a meio do turno, que
  antes não se viam; menos de 6 h cobertas por tarefeiros não geram alerta. Durante o turno nada muda. Simulação igual antes e depois.

- 2026-12-24: Tema, nome e gravações (pedido do RG). O tema por omissão passa a claro (Hospital), só para quem ainda não
  escolheu: a escolha fica no browser (`sns_tema`) e, antes de haver essa preferência, vale o tema do último jogo gravado. O
  nome inicial é "Dr. Sousa Martins", editável. Há três espaços de gravação: o 1 usa a chave antiga (`sns_manager_save`), por
  isso ninguém perde o jogo que tinha. Cada jogo grava no seu espaço, também no fim do turno. Um jogo novo ocupa o primeiro
  espaço vazio e só pergunta qual substituir quando os três estão ocupados; a gravação antiga só desaparece quando o jogo novo
  grava pela primeira vez. "Guardar aqui", no menu, copia o jogo aberto para outro espaço e passa a usá-lo. Apagar e
  substituir pedem um segundo toque.

- 2026-12-24: Hospital inicial (pedido do RG). Um jogo novo abre com o Hospital de Vila Franca de Xira já escolhido, em vez de
  Santarém; continua a poder escolher-se outro no menu. Os jogos gravados mantêm o hospital que tinham, e os muito antigos, que
  não o guardavam, continuam em Santarém (`HOSPITAL_JOGOS_ANTIGOS`).

- 2026-12-24: Marcas de equipamento (pedido do RG). Cada tipo vende-se em três ou quatro marcas, com nomes de paródia
  (`MARCAS_EQUIP`): Mindrei (barata, rende menos e avaria), Fílipes (referência), Dragão Medical (menos erros), Getingue (menos
  fadiga) e Simãos Healthy (rende mais, com manutenção). A Fílipes é o equipamento que já existia, com o mesmo preço e efeito, e
  é a marca dos jogos gravados. Como não há limite de equipamentos por sala, as marcas caras dão o que comprar mais unidades
  baratas não dá: a redução de erros e de fadiga conta só o melhor equipamento do sector, e a manutenção paga-se todos os
  turnos, mesmo com o equipamento guardado. Uma avaria para o equipamento no turno seguinte e só acontece ao que está num
  sector; uma cama ocupada não avaria. Sem equipamento comprado, a simulação é igual à de antes.

- 2026-12-24: Doentes com história (pedido do RG, primeira de sete ideias para dar história e surpresa). Doze casos com nome em
  `data/doentes.js`, cada um com cenas ligadas entre si. Uma cena no máximo por turno, a partir do segundo turno do jogo, com
  uma história nova em cada dois a três turnos (`HISTORIAS`). A janela para o turno, mostra o custo conhecido de cada opção e
  esconde o desfecho, que é sorteado; fechar a janela adia a decisão até ao fim do turno, e sem decisão aplica-se a opção por
  omissão. O doente é só narrativa: não ocupa maca nem conta nas altas, os efeitos são reputação, dinheiro, moral, confiança
  da tutela e modificadores temporários. Os sorteios têm semente própria, gravada no jogo, e não gastam `aleatorio()`. Os
  cenários não têm histórias, para todos jogarem o mesmo. Equilíbrio (10 sementes × 56 turnos): sem gestão −€1 625 → −€1 464
  por turno e 1,06 → 0,99 mortes; a contratar até 28 pessoas +€2 072 → +€2 205 e 0,22 mortes nos dois.

- 2026-12-24: Calendário português (ideia 2). Cada mês da Liga (14 turnos, uma semana de segunda a domingo) é um mês do ano; um
  jogo novo começa em março, mês calmo, e mudar de hospital não volta ao início do ano. As épocas de `data/calendario.js`
  mudam a afluência, a mistura de prioridades na triagem e as camas, conforme a zona do hospital (litoral, cidade, interior).
  É tudo fixo e avisado com antecedência no cartão Próximas horas: a surpresa fica para as histórias, o calendário
  recompensa quem prepara a escala. Há épocas calmas para compensar as cheias. Não gasta `aleatorio()` e não conta nos
  cenários. Equilíbrio (32 sementes × 56 turnos): sem gestão −€1 627 → −€1 709 por turno e 1,01 → 1,03 mortes; a contratar
  até 28 pessoas +€2 107 → +€1 896 e 0,25 → 0,27 mortes.

- 2026-12-24: Obras no hospital (ideia 3). Seis obras em `data/obras.js`, uma de cada vez, pagas à cabeça: durante os turnos
  de obra a sala perde lugares ou ritmo e depois fica com mais. Ao ritmo normal pode haver até três turnos de atraso; também
  de noite custa mais, acaba antes e não se atrasa. Quem estava nas macas que saem volta à fila da triagem. As melhorias
  imediatas que já existiam (Lab Fast-Track, RX digital, UICD) ficam como estavam. Os atrasos usam `sorteioHistoria()`. Sem obras, a
  simulação é igual à de antes. Uma obra de lugares só compensa com equipa para os usar; a da triagem é a que mais rende e
  por isso é cara. Ao mudar de hospital as obras ficam para trás.

- 2026-12-24: Crises em cadeia (ideia 4). Cinco crises em `data/crises.js` usam o motor das histórias: ataque informático, falha de
  energia, rotura de água, bactéria resistente e mala abandonada. São raras (a partir do 9.º turno, com 12 de intervalo) e
  começam cedo no turno, para cada escolha abrir a seguinte ainda no mesmo turno; a janela mostra o caminho já feito. Adiar a
  reparação do gerador no Gabinete faz o gerador falhar na crise de energia. Não há crises nos cenários. Equilíbrio, sempre com a
  opção por omissão (32 sementes × 56 turnos): sem gestão −€1 709 → −€1 942 por turno; a contratar +€1 896 → +€1 675; mortes
  1,03 e 0,27 → 0,31. Decidir bem custa menos.

- 2026-12-24: Desafio do dia (ideia 5). A data local escolhe o tema, o hospital e a semente, por isso não é preciso servidor: com
  as mesmas decisões o resultado é o mesmo em qualquer browser. É um cenário de um turno (`id: 'dia'`). O primeiro turno
  de um jogo novo resolve-se sozinho; por isso herda-se a urgência cheia, com mais 35% de doentes, €60 000 e sem tarefeiros
  automáticos. Conta a primeira tentativa acabada, guardada no browser; as outras são treino. É só honra: sem servidor não há
  forma de confirmar resultados. Partilham-se pontos e cinco metas em quadrados, sem revelar decisões. Não ocupa espaço
  de gravação, e o jogo aberto grava-se antes de começar. Em 26 dias simulados: sem gestão 649 pontos e 2,2 metas em média; a
  contratar 11 pessoas, 781 e 2,8.

- 2026-12-24: Rede regional (ideia 6). Três vizinhos, os rivais da liga mais próximos, com relação de 0 a 100, carga e memória
  das últimas cinco interações. Durante o turno pode-se desviar ambulâncias (−30% de doentes em três horas, uma vez por turno) e
  transferir quem espera cama; o ecrã diz antes se aceitam e porquê, sem sorteio. Cada pedido gasta relação e só se recupera
  ajudando quando são eles a pedir, no Gabinete. Com má relação mandam ambulâncias; com boa, abrem camas. Não responder custa
  menos do que recusar, para quem ignora a rede não ser castigado. Nos cenários há as ações, mas não os pedidos. Equilíbrio sem
  usar a rede (32 sementes × 56 turnos): sem gestão −€1 942 → −€1 719 por turno; a contratar +€1 675 → +€1 828; mortes iguais
  (as diferenças são de outra sequência de histórias).

- 2026-12-24: Som e medalhas (ideia 7). O som é feito em Web Audio, sem ficheiros nem dependências: murmúrio da sala conforme
  os doentes, monitor quando há alguém na Reanimação, alarmes, sirene e altifalante. Vem ligado, a volume moderado, com botão
  de silêncio no menu lateral e volume nas Preferências; só toca com o turno a correr e a página à vista, e nada existe só em
  som. As 29 medalhas são do jogador e não do jogo gravado: ficam no browser, sem prémios, para não mexerem no
  equilíbrio. Dez são secretas, quase todas de azar ou de asneiras.

- 2026-12-24: Liderança e escalas dentro do Gabinete (pedido do RG). Deixa de haver entrada própria no menu lateral. O Gabinete
  tem duas vistas no topo, "Decisões e objetivos" e "Liderança e escalas", porque numa só página a escala ficava por baixo de
  todos os cartões. Os alertas e o mapa continuam a abrir a escala diretamente.

- 2027-01-01: Revisão final da interface (pedido do RG; método "UI Finish-Gate Reviewer"). Quatro correções. (1) A pausa por
  fila na triagem só sugere reforço se houver quem possa ir; senão propõe desviar ambulâncias, com botão no painel, ou
  remete para a escala entre turnos. O painel da sala usa os mesmos limites dos alertas e deixa de dizer "Sem alertas" com a
  fila cheia ou exames atrasados. (2) Os alertas graves aparecem ao lado do gargalo, no máximo dois e um "+N", sem repetir
  o sector que o gargalo já explica; a fila do MCDT tem contador no mapa. (3) No telemóvel a Liga mostra posição,
  hospital, reputação e pontos; diretor, turnos e turnos eficazes passam para baixo do nome. (4) O Gabinete abre na caixa de
  entrada; saldo, reputação e Liga só no cabeçalho. Simulação igual antes e depois.
