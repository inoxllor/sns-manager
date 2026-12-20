// Dados: equipa inicial e candidatos do mercado de trabalho.
// Pode ser editado à mão ou por outra IA sem tocar na lógica do jogo.
// Salários brutos por turno de 12h (valores realistas SNS). avatarIdx: 0 a 32.
// Cada id tem de ser único entre STAFF_INICIAL e MERCADO_INICIAL.

const STAFF_INICIAL = [
    {
        id: 1,
        name: 'Dra. Ana Silva',
        role: 'medico',
        spec: 'Medicina Interna',
        exp: 88,
        fatigue: 0,
        salary: 380,
        avatarIdx: 1,
        assignedSector: 'reanima',
    },
    {
        id: 2,
        name: 'Dr. Pedro Santos',
        role: 'medico',
        spec: 'Cirurgia Geral',
        exp: 80,
        fatigue: 0,
        salary: 350,
        avatarIdx: 4,
        assignedSector: 'laranja',
    },
    {
        id: 3,
        name: 'Dr. Rodrigo Neves',
        role: 'medico',
        spec: 'Clínica Geral',
        exp: 75,
        fatigue: 0,
        salary: 330,
        avatarIdx: 7,
        assignedSector: 'amarelo',
    },
    {
        id: 4,
        name: 'Enf. Maria João',
        role: 'enfermeiro',
        spec: 'Urgências',
        exp: 92,
        fatigue: 0,
        salary: 195,
        avatarIdx: 8,
        assignedSector: 'triagem',
    },
    {
        id: 5,
        name: 'Enf. Carlos Lima',
        role: 'enfermeiro',
        spec: 'Cuidados Intensivos',
        exp: 85,
        fatigue: 0,
        salary: 180,
        avatarIdx: 12,
        assignedSector: 'triagem',
    },
    {
        id: 6,
        name: 'Enf. Sofia Ramos',
        role: 'enfermeiro',
        spec: 'Triagem Manchester',
        exp: 78,
        fatigue: 0,
        salary: 165,
        avatarIdx: 14,
        assignedSector: 'triagem',
    },
    {
        id: 7,
        name: 'Tec. Rui Costa',
        role: 'tecnico',
        spec: 'Imagiologia',
        exp: 82,
        fatigue: 0,
        salary: 145,
        avatarIdx: 18,
        assignedSector: 'mcdt',
    },
    {
        id: 8,
        name: 'Aux. Manuel Bento',
        role: 'auxiliar',
        spec: 'Apoio Geral',
        exp: 74,
        fatigue: 0,
        salary: 100,
        avatarIdx: 22,
        assignedSector: 'verde',
    },
];

const MERCADO_INICIAL = [
    { id: 101, name: 'Dra. Inês Coimbra', role: 'medico', spec: 'Pediatria', exp: 90, salary: 400, avatarIdx: 2 },
    { id: 102, name: 'Dr. Miguel Ferreira', role: 'medico', spec: 'Cardiologia', exp: 94, salary: 420, avatarIdx: 5 },
    { id: 103, name: 'Enf. Tiago Mendes', role: 'enfermeiro', spec: 'Reanimação', exp: 86, salary: 185, avatarIdx: 10 },
    { id: 104, name: 'Enf. Beatriz Rocha', role: 'enfermeiro', spec: 'Geral', exp: 80, salary: 170, avatarIdx: 15 },
    { id: 105, name: 'Tec. Gonçalo Alves', role: 'tecnico', spec: 'Análises Clínicas', exp: 83, salary: 150, avatarIdx: 19 },
    { id: 106, name: 'Aux. Teresa Melo', role: 'auxiliar', spec: 'Logística Hospitalar', exp: 72, salary: 95, avatarIdx: 25 },
];

// Especialidades e os sectores onde rendem mais (bónus EXPERIENCIA.bonusEspecialidade em js/config.js).
const AFINIDADE_ESPECIALIDADE = {
    'Cuidados Intensivos': ['reanima'],
    Reanimação: ['reanima'],
    Cardiologia: ['reanima', 'laranja'],
    Urgências: ['reanima', 'laranja', 'triagem'],
    'Cirurgia Geral': ['laranja'],
    'Medicina Interna': ['laranja', 'amarelo'],
    'Clínica Geral': ['amarelo', 'verde'],
    Pediatria: ['amarelo', 'verde'],
    Ortopedia: ['amarelo'],
    'Triagem Manchester': ['triagem'],
    Imagiologia: ['mcdt'],
    'Análises Clínicas': ['mcdt'],
    Cardiopneumologia: ['mcdt'],
    'Apoio Geral': ['verde'],
    'Logística Hospitalar': ['verde'],
};

// Gerador de candidatos novos para o mercado (renovado no fim de cada turno).
// exp: intervalo de experiência; salario: intervalo por turno (mais experiência = mais caro).
const GERADOR_CANDIDATOS = {
    nomesF: ['Ana', 'Beatriz', 'Carolina', 'Catarina', 'Daniela', 'Filipa', 'Helena', 'Joana', 'Leonor', 'Mariana', 'Marta', 'Rita'],
    nomesM: ['André', 'Bruno', 'Diogo', 'Duarte', 'Francisco', 'Hugo', 'João', 'Luís', 'Nuno', 'Ricardo', 'Tomás', 'Vasco'],
    apelidos: ['Almeida', 'Barbosa', 'Cardoso', 'Correia', 'Faria', 'Gomes', 'Lopes', 'Marques', 'Moreira', 'Pinto', 'Sousa', 'Teixeira'],
    pesoPapel: { medico: 4, enfermeiro: 3, tecnico: 1.5, auxiliar: 1.5 },
    papeis: {
        medico: {
            prefixoF: 'Dra.',
            prefixoM: 'Dr.',
            specs: ['Urgências', 'Medicina Interna', 'Clínica Geral', 'Cirurgia Geral', 'Cuidados Intensivos', 'Cardiologia', 'Ortopedia'],
            exp: [55, 96],
            salario: [280, 440],
        },
        enfermeiro: {
            prefixoF: 'Enf.',
            prefixoM: 'Enf.',
            specs: ['Triagem Manchester', 'Urgências', 'Reanimação', 'Geral'],
            exp: [55, 95],
            salario: [140, 200],
        },
        tecnico: {
            prefixoF: 'Tec.',
            prefixoM: 'Tec.',
            specs: ['Imagiologia', 'Análises Clínicas', 'Cardiopneumologia'],
            exp: [55, 92],
            salario: [120, 165],
        },
        auxiliar: { prefixoF: 'Aux.', prefixoM: 'Aux.', specs: ['Apoio Geral', 'Logística Hospitalar'], exp: [50, 85], salario: [80, 110] },
    },
};
