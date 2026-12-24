// --- ESTADO GLOBAL DA APLICAÇÃO ---
// Todo o estado do jogo vive aqui (é o que se grava). Os dados iniciais vêm de data/*.js.
// Ao acrescentar um campo novo, dar-lhe também um valor por omissão em
// aplicarCompatibilidade() (js/persistencia.js), para os jogos gravados antigos.
// Cópia profunda: os atributos de cada profissional mudam durante o jogo e não podem tocar nos dados iniciais
const copiar = (lista) => JSON.parse(JSON.stringify(lista));

const state = {
    directorName: 'Dr. Sousa Martins',
    selectedAvatar: 0,
    hospitalId: HOSPITAL_INICIAL, // id em HOSPITAIS_SNS (data/hospitais.js)
    hospitalName: HOSPITAIS_SNS.find((h) => h.id === HOSPITAL_INICIAL).nome,
    theme: 'theme-hospital',
    autoAbrirFluxo: false,
    budget: 500000,
    reputation: 100,
    turnCount: 0,
    shiftMinutes: 0,
    shiftDuration: 720, // 12h = 720 minutos simulados
    shiftRunning: false,
    speed: 1000,
    timerId: null,

    chiefDoctorId: null,
    chiefNurseId: null,
    strategyDoctors: 'padrao',
    strategyNurses: 'padrao',

    staff: copiar(STAFF_INICIAL),
    market: copiar(MERCADO_INICIAL),
    pessoaSeq: 200, // próximo id para candidatos gerados no mercado

    rooms: {
        reanima: { max: 2, current: 0 },
        laranja: { max: 6, current: 0 },
        amarelo: { max: 12, current: 0 },
        verde: { max: 20, current: 0 },
    },

    flow: { admissao: 0, triagem: 0, ecg: 0, img: 0, lab: 0, urgencia: 0, altas: 0, internados: 0 },

    // Equipamento adquirido (instâncias). Cada peça pode ser alocada a um sector.
    equipment: [],
    equipSeq: 1000,
    // Contadores por turno (reiniciados no início de cada turno)
    // (espera: minutos acumulados e saídas por fila, para os tempos médios por cor)
    turno: {
        altas: 0,
        internados: 0,
        criticosPerdidos: 0,
        eventosAdversos: 0,
        receita: 0,
        custos: 0,
        chegadas: 0,
        espera: Object.fromEntries(['triagem', ...SALAS, 'cama'].map((k) => [k, { minutos: 0, saidas: 0 }])),
        entradas: Object.fromEntries(SALAS.map((k) => [k, 0])),
    },

    upgrades: { labFast: false, rxDigital: false, uicd: false, pharmaStock: 100 },
    // Pedidos MCDT agregados por sala (sem identidade clínica individual).
    mcdt: {
        proximoId: 1,
        avaliados: 0,
        fila: [],
        emCurso: [],
        aguardam: { reanima: 0, laranja: 0, amarelo: 0, verde: 0 },
        resultados: Object.fromEntries(SALAS.map((sala) => [sala, { laboratorio: 0, imagem: 0 }])),
        concluidos: 0,
    },
    // Doentes com decisão de internamento à espera de cama, por sala (ocupam macas; js/simulacao.js)
    internamento: { aguardam: { laranja: 0, amarelo: 0, verde: 0 } },

    // Tabela da Liga SNS: jogador + rivais da mesma região (montarLiga em js/liga.js)
    league: [],
    // Liga dinâmica (js/liga.js): mês corrente, turnos já jogados nele e resultados dos meses fechados
    liga: { mes: 1, turnoNoMes: 0, resultados: [] },
    // Indicadores por turno (js/indicadores.js), os últimos INDICADORES.maxHistorico
    historico: [],

    // Progressão: turnos consecutivos sem perder doentes na Reanimação e sistemas já desbloqueados.
    progressao: { turnosSeguros: 0, desbloqueados: [] },

    // Objetivos de turno, desafios e reconhecimento do hospital (js/desafios.js)
    desafios: null,

    // Gabinete do diretor: assuntos por decidir, decisões tomadas e efeitos temporários (js/gabinete.js)
    gabinete: { caixa: [], historico: [], seq: 1 },
    modificadores: [],

    // Escalas (js/escalas.js): true = a escala semanal refaz-se sozinha no início de cada semana
    escalaAuto: false,
    // true = tarefeiros entram sozinhos nas horas em que um sector não tem ninguém na escala
    tarefeirosAuto: true,
    // Presets de escala guardados pelo jogador (guardarPresetEscala em js/escalas.js)
    presetsEscala: [],
    // Cenário oficial em curso ou acabado (js/cenarios.js); null em carreira livre
    cenario: null,
    // Objetivos da tutela por época (js/tutela.js): época, confiança, acumulados e histórico
    tutela: null,
    // Internato médico (js/internos.js): internos à espera de colocação e turno do próximo concurso
    internato: { vagas: [], proximoConcurso: 0, seq: 100000 },
    // Imprensa (js/imprensa.js): notícias recentes, conferência por responder, último turno de cada tipo
    imprensa: { noticias: [], conferencia: null, ultimoTipo: {} },
    // Carreira do diretor (js/carreira.js): prestígio, hospitais, prémios e propostas
    carreira: null,
    // Histórias de doentes (js/historias.js): cena ativa, cenas marcadas e diário
    historias: null,
    // Hospitais vizinhos (js/rede.js): relação, carga, memória e pedido por responder
    rede: null,
    // Calendário português (js/calendario.js): mês do ano em que o jogo começou
    calendario: null,
    // Obras do hospital (js/obras.js): a que está em curso e as feitas
    obras: null,
};
