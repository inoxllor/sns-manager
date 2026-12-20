// Dados: equipa inicial e candidatos do mercado de trabalho.
// Pode ser editado à mão ou por outra IA sem tocar na lógica do jogo.
// Salários brutos por turno de 12h (valores realistas SNS). avatarIdx: 0 a 32.
// Cada id tem de ser único entre STAFF_INICIAL e MERCADO_INICIAL.
const PERKS = {
    decisao_rapida: {
        nome: 'Decisão rápida',
        emoji: '⚡',
        desc: '+12% ritmo médico',
        efeito: 'ritmo',
        valor: 0.12,
        papeis: ['medico'],
    },
    lideranca_clinica: {
        nome: 'Liderança clínica',
        emoji: '👑',
        desc: '+8% ritmo médico',
        efeito: 'ritmo',
        valor: 0.08,
        papeis: ['medico'],
    },
    triagem_manchester: {
        nome: 'Especialista Manchester',
        emoji: '🚦',
        desc: '+2 doentes triados por passo',
        efeito: 'triagem',
        valor: 2,
        papeis: ['enfermeiro'],
    },
    vigilancia_clinica: {
        nome: 'Vigilância clínica',
        emoji: '🩺',
        desc: '+10% ritmo',
        efeito: 'ritmo',
        valor: 0.1,
        papeis: ['enfermeiro'],
    },
    diagnostico_preciso: {
        nome: 'Diagnóstico preciso',
        emoji: '🔬',
        desc: '+20% velocidade MCDT',
        efeito: 'mcdt',
        valor: 0.2,
        papeis: ['tecnico'],
    },
    fluxo_digital: {
        nome: 'Fluxo digital',
        emoji: '💻',
        desc: '+10% velocidade MCDT',
        efeito: 'mcdt',
        valor: 0.1,
        papeis: ['tecnico'],
    },
    logistica_agil: {
        nome: 'Logística ágil',
        emoji: '📦',
        desc: '+12% ritmo no Verde',
        efeito: 'ritmo',
        valor: 0.12,
        papeis: ['auxiliar'],
        sectores: ['verde'],
    },
    controlo_infeccao: {
        nome: 'Controlo de infecção',
        emoji: '🧼',
        desc: '-1 fadiga por passo',
        efeito: 'fadiga',
        valor: 1,
        papeis: ['auxiliar'],
    },
    resiliencia: {
        nome: 'Resiliência',
        emoji: '🌿',
        desc: '-1 fadiga por passo',
        efeito: 'fadiga',
        valor: 1,
        papeis: ['medico', 'enfermeiro', 'auxiliar', 'tecnico'],
    },
    versatilidade: {
        nome: 'Versatilidade',
        emoji: '🔄',
        desc: '+5% ritmo',
        efeito: 'ritmo',
        valor: 0.05,
        papeis: ['medico', 'enfermeiro', 'auxiliar', 'tecnico'],
    },
};

const STAFF_INICIAL = [
    { id: 1, name: 'Dra. Ana Silva', role: 'medico', spec: 'Medicina Interna', exp: 88, perks: ['decisao_rapida', 'resiliencia'], fatigue: 0, salary: 380, avatarIdx: 1, assignedSector: 'reanima' },
    { id: 2, name: 'Dr. Pedro Santos', role: 'medico', spec: 'Cirurgia Geral', exp: 80, perks: ['lideranca_clinica', 'versatilidade'], fatigue: 0, salary: 350, avatarIdx: 4, assignedSector: 'laranja' },
    { id: 3, name: 'Dr. Rodrigo Neves', role: 'medico', spec: 'Clínica Geral', exp: 75, perks: ['decisao_rapida', 'versatilidade'], fatigue: 0, salary: 330, avatarIdx: 7, assignedSector: 'amarelo' },
    { id: 4, name: 'Enf. Maria João', role: 'enfermeiro', spec: 'Urgências', exp: 92, perks: ['triagem_manchester', 'resiliencia'], fatigue: 0, salary: 195, avatarIdx: 8, assignedSector: 'triagem' },
    { id: 5, name: 'Enf. Carlos Lima', role: 'enfermeiro', spec: 'Cuidados Intensivos', exp: 85, perks: ['vigilancia_clinica', 'resiliencia'], fatigue: 0, salary: 180, avatarIdx: 12, assignedSector: 'triagem' },
    { id: 6, name: 'Enf. Sofia Ramos', role: 'enfermeiro', spec: 'Triagem Manchester', exp: 78, perks: ['triagem_manchester', 'versatilidade'], fatigue: 0, salary: 165, avatarIdx: 14, assignedSector: 'triagem' },
    { id: 7, name: 'Tec. Rui Costa', role: 'tecnico', spec: 'Imagiologia', exp: 82, perks: ['diagnostico_preciso', 'fluxo_digital'], fatigue: 0, salary: 145, avatarIdx: 18, assignedSector: 'mcdt' },
    { id: 8, name: 'Aux. Manuel Bento', role: 'auxiliar', spec: 'Apoio Geral', exp: 74, perks: ['logistica_agil', 'controlo_infeccao'], fatigue: 0, salary: 100, avatarIdx: 22, assignedSector: 'verde' },
];

const MERCADO_INICIAL = [
    { id: 101, name: 'Dra. Inês Coimbra', role: 'medico', spec: 'Pediatria', exp: 90, perks: ['decisao_rapida', 'versatilidade'], salary: 400, avatarIdx: 2 },
    { id: 102, name: 'Dr. Miguel Ferreira', role: 'medico', spec: 'Cardiologia', exp: 94, perks: ['decisao_rapida', 'lideranca_clinica'], salary: 420, avatarIdx: 5 },
    { id: 103, name: 'Enf. Tiago Mendes', role: 'enfermeiro', spec: 'Reanimação', exp: 86, perks: ['vigilancia_clinica', 'resiliencia'], salary: 185, avatarIdx: 10 },
    { id: 104, name: 'Enf. Beatriz Rocha', role: 'enfermeiro', spec: 'Geral', exp: 80, perks: ['triagem_manchester', 'resiliencia'], salary: 170, avatarIdx: 15 },
    { id: 105, name: 'Tec. Gonçalo Alves', role: 'tecnico', spec: 'Análises Clínicas', exp: 83, perks: ['diagnostico_preciso', 'versatilidade'], salary: 150, avatarIdx: 19 },
    { id: 106, name: 'Aux. Teresa Melo', role: 'auxiliar', spec: 'Logística Hospitalar', exp: 72, perks: ['logistica_agil', 'controlo_infeccao'], salary: 95, avatarIdx: 25 },
];
