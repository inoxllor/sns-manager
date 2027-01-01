// Nomes curtos dos sectores (cartões da equipa, gabinete)
const NOME_SECTOR_CURTO = {
    triagem: 'Triagem',
    reanima: 'Reanimação',
    laranja: 'Laranjas',
    amarelo: 'Amarelos',
    verde: 'Verdes',
    mcdt: 'MCDT',
};

// --- CONFIGURAÇÃO DE SECTORES (papel exigido, lotação de pessoal, sala associada) ---
const SECTORS = {
    triagem: {
        nome: '🚨 Triagem de Manchester',
        papelReq: 'enfermeiro',
        slots: 3,
        sala: null,
        desc: 'Classifica os doentes por prioridade clínica',
    },
    reanima: { nome: '🔴 Sala de Reanimação', papelReq: 'medico', slots: 2, sala: 'reanima', desc: 'Doentes críticos / emergentes' },
    laranja: { nome: '🟠 Sector Laranja', papelReq: 'medico', slots: 3, sala: 'laranja', desc: 'Muito urgentes' },
    amarelo: { nome: '🟡 Sector Amarelo', papelReq: 'medico', slots: 3, sala: 'amarelo', desc: 'Urgentes' },
    verde: { nome: '🟢 Sector Verde', papelReq: 'auxiliar', slots: 2, sala: 'verde', desc: 'Pouco / não urgentes' },
    mcdt: { nome: '🔬 MCDT / Imagiologia', papelReq: 'tecnico', slots: 2, sala: null, desc: 'Análises, Raio-X, TC e ECG' },
};

// Salas de doentes por ordem de prioridade Manchester e lotação base de cada uma
const SALAS = ['reanima', 'laranja', 'amarelo', 'verde'];
const ROOM_BASE = { reanima: 2, laranja: 6, amarelo: 12, verde: 20 };

// Número de avatares em pixel art (js/avatares.js): opções no menu e sorteio de novos profissionais
const NUM_AVATARES = 64;

// --- PARÂMETROS ECONÓMICOS (financiamento do SNS) ---
const ECONOMIA = {
    // transferência base do SNS por turno. Escalas semanais: 3000 (era 1500) para a urgência com o
    // mínimo de pessoal (28) dar lucro; sem contratar, os tarefeiros deixam o turno no vermelho
    financiamentoBase: 3000,
    receitaPorAlta: 120, // financiamento por episódio resolvido (tipo GDH)
    receitaPorInternamento: 300, // encaminhados para internamento
    bonusReputacao: 60, // € por ponto de reputação acima de 70
    penalizacaoReputacao: 90, // € por ponto abaixo de 70
    multaCriticoPerdido: 800, // multa por morte (sem médico na Reanimação ou espera muito acima da meta: RISCO_CLINICO)
    custoEstrutura: 16700, // custos fixos de funcionamento por turno (energia, limpeza, segurança, manutenção)
    custoPorDoente: 60, // consumíveis e MCDT por doente atendido (alta ou internamento)
    // cuidados, refeições e vigilância de quem espera cama na urgência (~43 h por turno sem gestão ≈ €350;
    // compensa o ganho de ritmo das salas e mantém o saldo sem gestão igual ao de antes do internamento)
    custoHoraCama: 8,
};

// --- FADIGA E ESCALAS ---
const FADIGA = {
    // Fadiga ganha por cada 15 min de serviço, conforme a estratégia de escala (48 passos por turno)
    porPasso: { padrao: 1, rotativo: 0.6, intensivo: 1.6 },
    // Rendimento de cada profissional conforme a estratégia (rotativo descansa durante o turno)
    ritmoEstrategia: { padrao: 1, rotativo: 0.9, intensivo: 1.15 },
    // Por passo, quem não está no turno descansa. Com as escalas semanais a fadiga acumula ao longo da
    // semana: um turno de 12 h dá +48 e 12 h de folga tiram 17. Turnos espaçados recuperam tudo; semanas de
    // 48 h ou turnos seguidos acumulam até ao risco de baixa (ESCALA.baixaLimiar).
    recuperacaoSemSector: 0.35,
    limiarDesempenho: 50, // acima desta fadiga o desempenho começa a cair
    perdaMaxima: 0.5, // com 100% de fadiga o profissional rende metade
};

// --- EXPERIÊNCIA E ESPECIALIDADE ---
const EXPERIENCIA = {
    referencia: 80, // experiência que rende 1.0
    peso: 1 / 160, // cada ponto acima/abaixo de 80 vale ±0,6% (exp 96 → 1.10; exp 64 → 0.90)
    bonusEspecialidade: 1.15, // especialidade com afinidade ao sector (data/pessoal.js)
};

// --- ATRIBUTOS DOS PROFISSIONAIS (1 a 20, como nos jogos de gestão de futebol; js/profissionais.js) ---
// A referência rende 1.0; cada ponto acima ou abaixo vale o peso indicado.
const ATRIBUTOS = {
    lista: ['tecnica', 'rapidez', 'equipa', 'resistencia'],
    nomes: { tecnica: 'Técnica', rapidez: 'Rapidez', equipa: 'Trabalho em equipa', resistencia: 'Resistência' },
    descricao: {
        tecnica: 'qualidade clínica: ritmo e menos erros',
        rapidez: 'doentes vistos por hora',
        equipa: 'melhora o ritmo de todo o sector',
        resistencia: 'cansa-se menos em serviço',
    },
    min: 1,
    max: 20,
    referencia: 12,
    // Técnica 16 → +8% de qualidade; rapidez 16 → +8% de ritmo; média de equipa 16 → +4% no sector;
    // resistência 16 → -12% de fadiga ganha em serviço
    peso: { tecnica: 0.02, rapidez: 0.02, equipa: 0.01, resistencia: 0.03 },
    // Candidatos e equipa sem atributos: base = referência + (experiência - 75) / 10, mais o perfil do papel e
    // uma variação de -3 a +3 tirada de um hash do id (não gasta números aleatórios)
    expReferencia: 75,
    perfilPapel: {
        medico: { tecnica: 1, rapidez: 0, equipa: 0, resistencia: -1 },
        enfermeiro: { tecnica: 0, rapidez: 0, equipa: 1, resistencia: 0 },
        tecnico: { tecnica: 1, rapidez: 1, equipa: -1, resistencia: 0 },
        auxiliar: { tecnica: -1, rapidez: 0, equipa: 0, resistencia: 1 },
    },
    // Evolução: horas de serviço para ganhar um ponto (5 turnos de 12 h, cerca de 1,5 semanas), até ao potencial (soma dos 4)
    horasPorPonto: 60,
    margemPotencial: [2, 10], // pontos que ainda pode ganhar além da soma inicial (pelo hash do id)
    expPorPonto: 1, // experiência (0 a 100) ganha com cada ponto
};
// --- MORAL E CONVERSAS (js/moral.js) ---
// Moral de 0 a 100. A referência rende 1.0; a moral aproxima-se em cada turno de um alvo que depende da fadiga,
// das horas extra, das mortes, da reputação do hospital e do salário face ao valor de mercado.
const MORAL = {
    inicial: 70,
    referencia: 70,
    pesoRendimento: 0.002, // moral 100 → +6%; moral 20 → −10%
    aproximacao: 0.2, // fração da distância ao alvo percorrida em cada turno
    alvoBase: 64,
    feitio: 6, // cada pessoa tem um feitio fixo de −6 a +6 no alvo (hash do id)
    fadigaLimiar: 45, // fadiga no fim do turno acima da qual a moral desce
    porPontoFadiga: 0.6,
    horasExtra: 8, // semana acima das 40 h
    porMorte: 4, // por morte no turno (máximo maxMortes)
    maxMortes: 5,
    reputacaoRef: 90, // reputação acima puxa a moral para cima, abaixo para baixo
    porPontoReputacao: 0.3,
    porPontoSalario: 0.8, // por cada 1% de salário abaixo do valor de mercado
    pedidoLimiar: 55, // abaixo disto faz um pedido ao diretor
    pedidoPrazo: 4, // turnos para responder; depois conta como recusado
    pedidoIntervalo: 8, // turnos entre pedidos da mesma pessoa
    saidaLimiar: 20, // abaixo disto em saidaTurnos fechos seguidos, demite-se e vai para o privado
    saidaTurnos: 3,
    aumento: 0.1, // aumento aceite: +10% de salário
    efeitos: { aceitar: 25, conversarBem: 10, conversarMal: -6, recusar: -12, elogio: 6, formacao: 5, evolucao: 2 },
    conversaBase: 0.5, // probabilidade de uma conversa correr bem (mais 3% por ponto de trabalho em equipa acima de 12)
    conversaIntervalo: 7, // turnos entre elogios à mesma pessoa
};

// Formação paga: +1 num atributo, mesmo acima do potencial, no máximo uma vez por semana por profissional
const FORMACAO = { custoBase: 600, custoPorPonto: 90, intervaloTurnos: 14 };

// --- ERROS CLÍNICOS (eventos adversos) ---
const ERROS = {
    // Probabilidade base por doente tratado com uma equipa de qualidade 1.0.
    // Divide-se pelo quadrado da qualidade da equipa (cansada ou inexperiente erra mais).
    base: { reanima: 0.04, laranja: 0.025, amarelo: 0.01, verde: 0.003 },
    reputacao: 1.5, // pontos de reputação perdidos por evento adverso
    custo: 250, // € por evento adverso (reclamações, repetição de exames)
};

// --- EQUIPAMENTO (marcas em data/equipamentos.js) ---
const EQUIPAMENTO = {
    reparacao: 0.05, // custo de cada avaria: parte do custo de catálogo
};

// --- AFLUÊNCIA POR HORA DO DIA ---
const AFLUENCIA = {
    mediaPorPasso: 4, // doentes por 15 min com multiplicador 1.0
    // A reputação atrai ou afasta doentes: fator = 1 + (reputação - centro) × porPonto, limitado a [min, max]
    reputacao: { centro: 90, porPonto: 0.006, min: 0.8, max: 1.1 },
    inicioTurnoDia: 8, // turnos pares começam às 08:00, ímpares às 20:00
    // Parte de cada prioridade de Manchester na triagem (o calendário muda-as em certas épocas)
    prioridades: { reanima: 0.08, laranja: 0.2, amarelo: 0.37, verde: 0.35 },
    // Multiplicador por hora (0h a 23h): picos de manhã e ao fim do dia, noite calma
    porHora: [0.5, 0.4, 0.35, 0.3, 0.3, 0.35, 0.5, 0.8, 1.2, 1.45, 1.5, 1.4, 1.2, 1.1, 1.1, 1.2, 1.3, 1.4, 1.4, 1.3, 1.1, 0.9, 0.75, 0.6],
};

// --- LIGA SNS E INDICADORES (js/liga.js, js/indicadores.js) ---
const LIGA = {
    turnosPorMes: 14, // a tabela fecha e recomeça a cada 14 turnos (7 dias)
    pontosEficaz: 3, // bónus por turno eficaz (reputação ≥ repEficaz, sem críticos perdidos, Laranja dentro da meta)
    repEficaz: 80,
    penalCritico: 2, // pontos perdidos por cada morte
    // Fecho do mês: os primeiros ganham financiamento extra no mês seguinte, os últimos perdem
    premio: { lugares: 2, receita: 1.05 },
    castigo: { lugares: 2, receita: 0.95 },
    // Dimensões dos hospitais (data/hospitais.js), da maior para a menor. Os rivais da
    // região mais parecidos em dimensão com o hospital do jogador entram na liga.
    dimensoes: ['central', 'grande', 'medio'],
    // Perfis dos 5 rivais, do mais forte ao mais fraco (os maiores hospitais ficam com os
    // primeiros): reputação típica, oscilação por turno e probabilidade de turno eficaz.
    // São os da liga fixa anterior, para o equilíbrio não depender do hospital escolhido.
    escadaRivais: [
        { rep: 96, variacao: 4, eficacia: 0.85 },
        { rep: 95, variacao: 4, eficacia: 0.8 },
        { rep: 90, variacao: 5, eficacia: 0.65 },
        { rep: 88, variacao: 5, eficacia: 0.6 },
        { rep: 82, variacao: 6, eficacia: 0.45 },
    ],
};
// --- TUTELA: objetivos por época (js/tutela.js; textos em data/tutela.js) ---
// O conselho de administração fixa metas para cada época. No fim, cada objetivo cumprido dá confiança e um prémio,
// cada falhado tira confiança; abaixo do limite o diretor é despedido. Depois de uma época perfeita as metas apertam.
const TUTELA = {
    turnosPorEpoca: 56, // 4 semanas (4 meses da Liga SNS)
    confiancaInicial: 60,
    porCumprido: 8,
    porFalhado: -10,
    bonusTodos: 10, // confiança extra se cumprir todos
    limiteDespedimento: 15, // confiança abaixo disto no fim da época = despedido
    premioPorObjetivo: 10000, // € por objetivo cumprido
    reputacaoTodos: 5, // reputação extra se cumprir todos
    // Metas por dimensão do hospital (data/hospitais.js). Sem gestão cumpre-se cerca de metade.
    metas: {
        medio: { saldo: 0, mortes: 0.6, laranja: 70, liga: 4, reputacao: 80 },
        grande: { saldo: 20000, mortes: 0.5, laranja: 65, liga: 3, reputacao: 85 },
        central: { saldo: 40000, mortes: 0.4, laranja: 60, liga: 2, reputacao: 88 },
    },
    // Exigência: cada época perfeita sobe um nível (até 3). Por nível: +€15 000 de saldo, −15% de mortes,
    // −3 min nos Laranjas e meio lugar acima na Liga
    exigencia: { max: 3, saldo: 15000, mortes: 0.85, laranja: 3, liga: 0.5 },
};
// --- IMPRENSA E REPUTAÇÃO PÚBLICA (js/imprensa.js; textos em data/imprensa.js) ---
// No máximo uma notícia por turno, a mais importante. Notícias más tiram reputação e afastam os doentes menos graves
// (afluência); as boas trazem reputação e mais procura. Uma notícia má abre uma conferência de imprensa.
const IMPRENSA = {
    mortesNoticia: 3, // mortes num turno que fazem notícia
    caosFator: 1.5, // tempo médio dos Laranjas acima de 1,5 × a meta
    intervaloTipo: 6, // turnos até a mesma notícia poder repetir-se
    efeitos: {
        ma: { reputacao: -1, afluencia: 0.97, turnos: 2 },
        boa: { reputacao: 1, afluencia: 1.03, turnos: 2 },
    },
    prazoConferencia: 2, // turnos para responder à imprensa
    maxNoticias: 20, // notícias guardadas
};
// --- CALENDÁRIO (js/calendario.js; épocas em data/calendario.js) ---
const CALENDARIO = {
    mesInicial: 2, // um jogo novo começa em março, mês calmo (0 = janeiro)
};
// --- OBRAS DO HOSPITAL (js/obras.js; lista em data/obras.js) ---
const OBRAS_HOSPITAL = {
    // custo e duracao multiplicam os da obra; atraso: hipótese de atrasar um turno em cada fecho
    modos: {
        normal: { nome: 'Ritmo normal', custo: 1, duracao: 1, atraso: 0.1 },
        acelerada: { nome: 'Também de noite', custo: 1.35, duracao: 0.6, atraso: 0 },
    },
    maxAtrasos: 3,
    reputacaoInauguracao: 3,
};
// --- HISTÓRIAS (js/historias.js; textos em data/doentes.js): no máximo uma cena por turno ---
const HISTORIAS = {
    primeiroTurno: 1, // o primeiro turno do jogo (0) fica livre para aprender
    probabilidade: 0.6, // hipótese de começar uma história nova num turno sem continuações
    intervalo: 2, // turnos entre histórias novas
    repetirApos: 84, // uma história já vista só volta seis semanas depois
    janela: [60, 480], // minutos do turno em que a cena aparece
    maxDiario: 40, // decisões guardadas
};
// --- CRISES EM CADEIA (js/historias.js; textos em data/crises.js): raras, cada escolha abre a seguinte ---
const CRISE = {
    primeiroTurno: 8, // a primeira semana é para montar a equipa
    probabilidade: 0.15, // por turno, quando já passou o intervalo
    intervalo: 12, // turnos mínimos entre o início de duas crises
    janela: [60, 240], // começa cedo, para caberem várias decisões no mesmo turno
};
// --- REDE REGIONAL (js/rede.js; pedidos em data/rede.js) ---
const REDE = {
    relacaoInicial: 50, // 0 a 100
    recuperacao: 1, // pontos por turno de volta ao valor inicial
    cargasIniciais: [45, 60, 75], // ocupação da urgência de cada vizinho (e quantos são)
    carga: [30, 95], // entre que valores varia
    maxMemoria: 5,
    desvio: { afluencia: 0.7, minutos: 180, porTurno: 1, relacaoMinima: 35, cargaMaxima: 80, carga: 15, relacao: -8 },
    transferir: { maximo: 4, cargaPorDoente: 8, custo: 400, relacaoMinima: 25, relacao: -2 },
    pedido: { primeiroTurno: 3, intervalo: 3, probabilidade: 0.5, aceitar: 12, recusar: -10, semResposta: -4 },
    gesto: { ma: 25, boa: 75, probabilidade: 0.25 }, // relação para um gesto espontâneo, e a hipótese por turno
};
// --- CARREIRA DO DIRETOR (js/carreira.js; prémios em data/tutela.js) ---
// Prestígio 0–100: sobe com objetivos da tutela cumpridos e prémios. Uma boa época traz propostas de hospitais
// maiores; um despedimento traz propostas de hospitais da mesma dimensão ou menores.
const CARREIRA = {
    prestigioInicial: 30,
    porCumprido: 4,
    porFalhado: -3,
    porPremio: 5,
    despedimento: -15,
    propostasMinCumpridos: 4, // objetivos cumpridos numa época para receber propostas de hospitais maiores
    numPropostas: 2,
    orcamento: { medio: 500000, grande: 700000, central: 900000 }, // tesouraria ao chegar a um hospital novo
    confiancaPorPrestigio: 0.2, // confiança inicial da tutela no hospital novo: base + prestígio × 0,2
};
// --- RELATÓRIO DO TURNO (js/relatorio.js): só leitura dos dados, sem efeito na simulação ---
const RELATORIO = {
    amostraMinima: 5, // saídas mínimas para um tempo médio servir de comparação
    comparaveisMinimo: 2, // turnos da mesma hora necessários para falar em "habitual"
    comparaveisMaximo: 4,
    janelaTendencia: 6, // últimos 6 turnos (3 dias e 3 noites) contra os 6 anteriores
    // Pressão de um sector = atraso face à meta (até 3×) + parte do turno cheio × 2 + mortes
    pesos: { atraso: 1, atrasoMax: 3, cheia: 2, morte: 1 },
    gargaloMinimo: 0.5, // abaixo disto o turno não teve gargalo
    gargaloGrave: 1.5,
    limiares: { semEquipa: 10, cama: 20, exame: 20, semFarmacia: 10, triados: 50, porAtender: 5 }, // %; porAtender em doentes
    // margem: variação da média abaixo da qual o indicador se considera estável
    tendencias: [
        { id: 'laranja', tempo: true, nome: 'Tempo nos Laranjas', melhor: 'menos', margem: 5, unidade: 'min' },
        { id: 'amarelo', tempo: true, nome: 'Tempo nos Amarelos', melhor: 'menos', margem: 10, unidade: 'min' },
        { id: 'criticosPerdidos', nome: 'Mortes por turno', melhor: 'menos', margem: 0.3, unidade: '' },
        { id: 'erros', nome: 'Eventos adversos por turno', melhor: 'menos', margem: 1, unidade: '' },
        { id: 'saldo', nome: 'Saldo por turno', melhor: 'mais', margem: 1000, unidade: '€' },
        { id: 'fadiga', nome: 'Fadiga no fim do turno', melhor: 'menos', margem: 3, unidade: '%' },
    ],
};
const INDICADORES = {
    maxHistorico: 60, // turnos guardados em state.historico (30 dias)
};

// Desbloqueios de meta-gestão: turnos consecutivos sem mortes na Reanimação.
// --- OBJETIVOS DE TURNO E DESAFIOS (js/desafios.js, textos em data/desafios.js) ---
// Só dão pontos de reconhecimento; o único efeito fora deles é a confiança da tutela ao subir de nível.
const DESAFIOS = {
    // Meta = habitual × fator + passo, arredondada e dentro de [min, max]; 'inicial' enquanto não há habitual
    metas: {
        laranja: { inicial: 75, fator: 0.95, passo: 0, arredondar: 5, min: 60, max: 120 },
        escoamento: { inicial: 75, fator: 1, passo: 2, arredondar: 1, min: 60, max: 95 },
        saldo: { inicial: 0, fator: 1, passo: 300, arredondar: 100, min: -2000, max: 3000 },
        erros: { inicial: 5, fator: 0.95, passo: 0, arredondar: 1, min: 2, max: 8 },
        fadiga: { inicial: 30, fator: 0.95, passo: 0, arredondar: 1, min: 15, max: 60 },
    },
    pontosObjetivo: 3,
    pontosFalhado: -1, // só quando foi o jogador a escolher
    pontosEtapa: [5, 10, 20], // bronze, prata, ouro
    confiancaPorNivel: 3, // confiança da tutela ao subir de nível (3 níveis: +9 no máximo)
    acidentesExcecional: 5, // acidentes múltiplos num turno (o normal são 2) que o tornam excecional
};
const PROGRESSAO = {
    desbloqueios: { moral: 3, olheiros: 5, internato: 8, imprensa: 10 },
};

// --- DIAGNÓSTICO MCDT ---
// Modelo agregado: pedidos por sala, capacidade técnica e tempos em passos de 15 minutos.
const MCDT = {
    probabilidade: { reanima: 0, laranja: 0, amarelo: 0.25, verde: 0.08 },
    passos: { laboratorio: 2, imagem: 3 },
    limiarAtrasoPassos: 4, // 60 minutos sem resultado: alerta operacional, sem alterar o risco clínico
    // Análises apoiam decisões terapêuticas; imagiologia melhora sobretudo a orientação e o ritmo.
    reducaoErroLaboratorio: 0.65,
    reducaoErroImagem: 0.85,
    bonusRitmoImagem: 0.1, // ritmo adicional por resultado de imagem disponível, consumido no atendimento
};

// --- FARMÁCIA ---
const FARMACIA = {
    consumoPorDoente: { reanima: 0.4, laranja: 0.2, amarelo: 0.1, verde: 0.04 }, // % do stock por doente tratado
    avisoStock: 20, // aviso na consola abaixo desta percentagem
    ritmoSemStock: 0.6, // sem medicamentos, as salas tratam a 60%
    erroSemStock: 1.5, // e erram 50% mais
    custoReabastecer: 15000,
};

// --- TEMPOS MÉDIOS POR COR (minutos desde a triagem até sair da sala) ---
// Metas do jogo para pintar o painel: verde se dentro, laranja até ao dobro, vermelho acima.
const TEMPO_META = { triagem: 15, reanima: 45, laranja: 60, amarelo: 120, verde: 180 };

// --- RISCO CLÍNICO: mortes quando a espera prevista passa a meta ---
// Espera prevista = doentes em tratamento ÷ ritmo da sala (fila da triagem ÷ capacidade de triagem).
// Risco por doente e por passo de 15 min = base × excesso, com excesso = espera/meta − 1 (0 dentro da meta).
// Vermelhos e Laranjas morrem mais; Amarelos e Verdes raramente (pedido do RG, 2026-12-21).
// A Reanimação sem médico continua com a regra própria em processarAtendimento().
const RISCO_CLINICO = {
    basePorPasso: { triagem: 0.0003, reanima: 0.01, laranja: 0.0015, amarelo: 0.0002, verde: 0.00005 },
    excessoMax: 4, // a espera acima de 5× a meta já não aumenta mais o risco
    ritmoMinimo: 0.25, // evita dividir por zero quando a sala quase não atende
    reputacao: 1.5, // reputação perdida por morte
};

// --- MERCADO DE CONTRATAÇÃO ---
const MERCADO = {
    tamanhoMaximo: 14, // candidatos visíveis ao mesmo tempo (escalas semanais: são precisas ~28 pessoas)
    novosPorTurno: 3, // entram até 3 candidatos novos no fim de cada turno
    probSaida: 0.25, // cada candidato não contratado sai do mercado com esta probabilidade
    maxPerks: 2, // candidatos gerados trazem 0 a 2 perks (ver PERKS em data/pessoal.js)
};

// --- INTERNATO MÉDICO (js/internos.js): as camadas jovens do hospital ---
// Internos de especialidade: baratos, notas baixas e muito potencial; evoluem mais depressa e precisam de um
// especialista no mesmo sector (tutor). No fim do internato passam a especialistas ao valor de mercado.
const INTERNATO = {
    vagasPorConcurso: 2, // internos que o concurso coloca de cada vez
    intervaloConcurso: 14, // turnos entre concursos (uma semana)
    exp: [25, 45], // experiência inicial
    salario: [150, 190], // € por turno de 12 h
    atributoBase: 8, // atributos à volta de 8 (6 a 10)
    margemPotencial: [14, 22], // pontos que pode ganhar
    custoIntegracao: 500,
    fatorProgresso: 2, // ganha pontos ao dobro da velocidade
    expPorPonto: 3,
    semTutor: 0.7, // rendimento sem um especialista no mesmo sector nessa hora
    semanas: 8, // duração do internato no jogo (112 turnos, duas épocas)
    custoFormacao: 0.5, // formação a metade do preço
    specs: ['Medicina Interna', 'Cirurgia Geral', 'Ortopedia', 'Pediatria', 'Cardiologia', 'Medicina Geral e Familiar'],
};

// --- OLHEIROS E NEGOCIAÇÃO (js/mercado.js) ---
const OLHEIROS = {
    custo: 400, // € para um recrutador observar um candidato: revela os atributos e o potencial
    incerteza: [2, 3], // sem observação vê-se cada atributo com um intervalo de ± 2 a 3 pontos (pelo hash do id)
};
const NEGOCIACAO = {
    // Duração do contrato em semanas (14 turnos cada); 0 = sem termo. ajuste: salário pedido a mais ou a menos.
    contratos: {
        curto: { nome: '4 semanas', semanas: 4, ajuste: 0.1 },
        medio: { nome: '12 semanas', semanas: 12, ajuste: 0 },
        efetivo: { nome: 'Sem termo', semanas: 0, ajuste: -0.05 },
    },
    tolerancia: 0.15, // abaixo do pedido: a probabilidade de aceitar cai a zero a 15% de desconto
    porRival: 0.04, // cada ULS rival interessada tira 4 pontos à tolerância
    reputacao: 0.002, // cada ponto de reputação acima de 80 dá +0,2% de tolerância
    rejeicoesMax: 2, // à terceira proposta recusada o candidato desiste
    rivaisMax: 2, // até 2 ULS rivais interessadas em cada candidato (pelo hash do id e da nota)
    saidaPorRival: 0.5, // cada rival aumenta 50% a probabilidade de o candidato sair do mercado no fim do turno
    renovacaoMoral: 50, // no fim do contrato a termo renova se a moral chegar a isto, senão sai
    avisoTurnos: 14, // aviso uma semana antes do fim do contrato
};

// --- GABINETE DO DIRETOR (js/gabinete.js, assuntos em data/assuntos.js) ---
const GABINETE = {
    maxNovosPorTurno: 2, // no máximo 2 assuntos novos em cada fecho de turno
    maxCaixa: 6, // caixa de entrada cheia: não chegam mais assuntos
    maxHistorico: 30, // decisões guardadas no histórico (as mais recentes)
    intervaloRepeticao: 4, // o mesmo assunto só volta 4 turnos depois de decidido
};

// --- ESCALAS E REFORÇOS (js/escalas.js) ---
const ESCALA = {
    janela: 14, // turnos considerados para as horas extra (7 dias × 2 turnos = uma semana)
    fatorHorasExtra: 1.5, // cada hora acima de HORARIO.horasContrato na semana custa 150%
    baixaLimiar: 75, // fadiga no fim do turno acima da qual há risco de baixa
    baixaRiscoPorPonto: 0.015, // +1,5% de risco por ponto acima do limiar (fadiga 100 → 37,5%)
    baixaTurnos: [2, 4], // duração da baixa (turnos), sorteada
};

// --- ESCALAS SEMANAIS (js/escalas.js) ---
// A semana tem 14 turnos de jogo: dia 0 = segunda; turno de dia 08–20 e de noite 20–08.
// Cada profissional tem um código de turno por dia ('' = folga) que se repete todas as semanas.
// Médicos e técnicos fazem turnos de 12 h; enfermeiros e auxiliares de 8 h. O turno de 8 h da
// noite (N, 00–08) pertence ao dia anterior: cai no turno de noite do jogo desse dia.
const HORARIO = {
    duracao: { medico: 12, tecnico: 12, enfermeiro: 8, auxiliar: 8 },
    turnos: {
        12: { D: { inicio: 8, nome: 'Dia 08–20' }, N: { inicio: 20, nome: 'Noite 20–08' } },
        8: {
            M: { inicio: 8, nome: 'Manhã 08–16' },
            T: { inicio: 16, nome: 'Tarde 16–24' },
            N: { inicio: 24, nome: 'Noite 00–08' },
        },
    },
    horasContrato: 40, // horas por semana; acima disto pagam-se horas extra
    horasMaximo: 48, // limite legal: a escala não aceita mais horas por semana
    descansoMinimo: 11, // horas de descanso obrigatórias entre dois turnos
    ordemDias: [0, 2, 4, 6, 1, 3, 5], // ordem em que a escala automática preenche os dias (espalha as folgas)
};

// Pontuação dos cenários (pontuacaoCenario em js/cenarios.js). Os pesos de cada cenário multiplicam
// as penalizações de erros e atrasos. Ordem de grandeza: um bom turno de dia ≈ 160 altas ≈ 200 pontos.
const CENARIO_PONTOS = {
    porAlta: 1,
    porInternamento: 2,
    porReputacao: 5, // reputação no fim do cenário (0–100)
    eurosPorPonto: 500, // saldo acumulado do cenário: 1 ponto por cada €500 (negativo desconta)
    porMorte: 40, // crítico perdido
    porErro: 5, // evento adverso
    porBaixa: 15, // baixa por exaustão
    minutosAtrasoPorPonto: 10, // minutos do tempo médio Laranja acima da meta, somados por turno
    recordesPorCenario: 5, // recordes guardados no browser por cenário
};

// Desafio do dia (js/desafio-dia.js; temas e metas em data/desafio-dia.js)
const DESAFIO_DIA = {
    primeiro: '2026-12-24', // dia do desafio n.º 1
    orcamento: 60000, // menos do que na carreira: num só turno, gastar tem de ser uma escolha
    // Num jogo novo o primeiro turno é fácil: aqui herda-se a urgência cheia do turno anterior e a equipa já cansada
    pressao: 1.35, // afluência, a multiplicar pela do tema
    reputacao: 80,
    fadiga: 35,
    salas: { reanima: 1, laranja: 5, amarelo: 11, verde: 15 },
    fila: { admissao: 10, triagem: 8 },
    passoTema: 5, // saltos na lista de temas e de hospitais de um dia para o outro (primos com o tamanho das listas)
    passoHospital: 11,
    maxGuardados: 400, // dias guardados no browser
    link: 'https://inoxllor.github.io/sns-manager/',
};

// Presets de escala (js/escalas.js). Os fixos geram a escala semanal; os do jogador guardam a atual.
// todosDeServico: escala completa (até à lotação de cada sector); folgaMaxima: escala mínima
// (uma pessoa por sector em cada hora, se houver gente).
const PRESETS_ESCALA = {
    reforco: {
        nome: 'Manhã reforçada',
        desc: 'Escala completa (todos até 40 h por semana), ritmo padrão',
        medicos: 'padrao',
        enfermeiros: 'padrao',
        todosDeServico: true,
    },
    economica: {
        nome: 'Noite económica',
        desc: 'Só o mínimo: uma pessoa por sector em cada hora, o resto de folga, turnos rotativos',
        medicos: 'rotativo',
        enfermeiros: 'rotativo',
        folgaMaxima: true,
    },
    inverno: {
        nome: 'Pico invernal',
        desc: 'Escala completa em sprint intensivo (+15% ritmo, mais fadiga)',
        medicos: 'intensivo',
        enfermeiros: 'intensivo',
        todosDeServico: true,
    },
};
const PRESETS_MAX = 5; // presets guardados pelo jogador
// Aviso de risco de baixa: a esta distância do fim do turno (minutos), com tempo para tirar do sector quem está exausto
const AVISO_BAIXA_MINUTOS = 60;

// Tarefeiros (prestadores por um turno): caros, sem perks nem afinidade, experiência sorteada
const TAREFEIRO = {
    custo: { medico: 720, enfermeiro: 360, auxiliar: 180, tecnico: 300 }, // € por turno de 12 h (paga-se à hora)
    exp: [55, 75],
    nomes: { medico: 'Dr(a). Tarefeiro', enfermeiro: 'Enf. Tarefeiro', auxiliar: 'Aux. Tarefeiro', tecnico: 'Tec. Tarefeiro' },
};

// --- PLANTA NO MAPA: limiares dos alertas de cada sector (estadoOperacional em js/regras.js) ---
const OPERACAO = {
    ocupacaoAviso: 0.9, // sala acima de 90% da lotação: aviso; cheia: alerta grave
    fadigaAviso: 70, // fadiga média da equipa do sector acima de 70%: aviso
    camaAviso: 0.25, // um quarto ou mais das macas da sala com doentes à espera de cama: aviso
};

// Alertas com ação (js/alertas.js). A fila da triagem mede-se face ao limiar da pausa inteligente.
const ALERTAS = {
    triagemAviso: 0.75, // a 75% do limiar: aviso; no limiar: grave
    triagemCritica: 2, // ao dobro do limiar: crítico
    mcdtGraveMin: 120, // exame à espera há 2 h ou mais: grave
    camasGrave: 0.5, // metade das macas da sala com doentes à espera de cama: grave
    farmaciaAviso: 40, // % de stock
    horasTarefeiroAviso: 6, // horas do próximo turno pagas a tarefeiros a partir das quais se avisa
    cargaParaCeder: 0.5, // um sector com metade da lotação ou menos pode ceder o seu único profissional
    maxAcoes: 3, // botões por alerta
    maxTopo: 2, // alertas graves ao lado do gargalo, no topo do ecrã; os outros contam-se num botão
};

// --- INTERNAMENTO E BOARDING (processarInternamento em js/simulacao.js) ---
// Quem fica internado a partir de Laranjas, Amarelos ou Verdes espera por cama na própria sala,
// a ocupar uma maca, até o internamento libertar uma vaga (a Reanimação segue para a UCI, que tem
// camas próprias). As vagas libertam-se sobretudo de dia, com as altas das enfermarias; vaga não
// usada num passo perde-se. Oferta de 24 h ≈ 1,5 × a procura média (~27 camas/dia com a equipa
// inicial): à noite acumulam-se doentes à espera, de dia escoam. Sem gestão: ~4 à espera no fim do
// turno e ~5 h de espera média por cama (5 sementes × 42 turnos).
const INTERNAMENTO = {
    salas: ['laranja', 'amarelo', 'verde'], // ordem de prioridade ao libertar vagas
    // Vagas libertadas por hora (0h a 23h): pico das altas das enfermarias entre as 11h e as 19h
    vagasPorHora: [
        0.52, 0.52, 0.52, 0.52, 0.52, 0.52, 0.52, 0.52, 1.5, 1.5, 1.5, 3.3, 3.3, 3.3, 3.3, 3.3, 3.3, 3.3, 3.3, 1.8, 0.9, 0.9, 0.9, 0.9,
    ],
};

// --- GARGALO DOMINANTE (cargaDoSector em js/regras.js): carga 1 = sector no limite ---
const GARGALO = {
    cargaAviso: 0.75, // a partir de 75% da carga o cartão fica em aviso
    cargaSemEquipa: 1.5, // sector sem o papel exigido conta como acima do limite
};

// Obras compráveis no MCDT (mapa tático). mcdt: soma ao fatorMCDT, que acelera o desfecho em todas as salas.
const OBRAS = {
    labFast: { nome: 'Laboratório rápido', custo: 60000, mcdt: 0.25, desc: '+25% no fator de diagnóstico do hospital' },
    rxDigital: { nome: 'Radiologia digital', custo: 45000, mcdt: 0.2, desc: '+20% no fator de diagnóstico do hospital' },
    // vagas: camas de internamento a mais por hora, a qualquer hora (0,3 × 24 h ≈ 7 camas por dia)
    uicd: {
        nome: 'Unidade de internamento de curta duração',
        custo: 50000,
        mcdt: 0,
        vagas: 0.3,
        desc: 'Mais camas para quem espera internamento: liberta macas nas salas',
    },
};
