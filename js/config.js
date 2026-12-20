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

// --- PARÂMETROS ECONÓMICOS (financiamento do SNS) ---
const ECONOMIA = {
    financiamentoBase: 1500, // transferência base do SNS por turno
    receitaPorAlta: 120, // financiamento por episódio resolvido (tipo GDH)
    receitaPorInternamento: 300, // encaminhados para internamento
    bonusReputacao: 60, // € por ponto de reputação acima de 70
    penalizacaoReputacao: 90, // € por ponto abaixo de 70
    multaCriticoPerdido: 800, // penalização por doente crítico sem vaga
};
