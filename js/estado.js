// --- ESTADO GLOBAL DA APLICAÇÃO ---
// Todo o estado do jogo vive aqui (é o que se grava). Os dados iniciais vêm de data/*.js.
// Ao acrescentar um campo novo, dar-lhe também um valor por omissão em
// aplicarCompatibilidade() (js/persistencia.js), para os jogos gravados antigos.
const copiar = (lista) => lista.map((o) => ({ ...o }));

const state = {
    directorName: 'Dr. Henrique Vasconcelos',
    selectedAvatar: 0,
    hospitalName: 'Hospital Distrital de Santarém',
    theme: 'theme-cyberpunk',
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
    turno: { altas: 0, internados: 0, criticosPerdidos: 0, receita: 0, custos: 0 },

    upgrades: { labFast: false, rxDigital: false, pharmaStock: 100 },

    league: copiar(LIGA_INICIAL),
};
