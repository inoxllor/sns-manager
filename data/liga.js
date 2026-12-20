// Dados: hospitais da Liga SNS no início do jogo.
// A entrada com isPlayer: true é substituída pelo hospital do jogador.
// perfil (só rivais): rep = reputação típica, variacao = oscilação por turno,
// eficacia = probabilidade de um turno eficaz. Os rivais pontuam com a mesma fórmula
// que o jogador (js/liga.js); a tabela recomeça em cada mês de 14 turnos.

const LIGA_INICIAL = [
    {
        name: 'Hospital de Santa Maria (Lisboa)',
        director: 'Dr. Carlos Oliveira',
        turns: 0,
        v: 0,
        rep: 96,
        pts: 0,
        perfil: { rep: 96, variacao: 4, eficacia: 0.85 },
    },
    {
        name: 'Hospital de São João (Porto)',
        director: 'Dra. Maria Martins',
        turns: 0,
        v: 0,
        rep: 95,
        pts: 0,
        perfil: { rep: 95, variacao: 4, eficacia: 0.8 },
    },
    { name: 'Hospital Distrital de Santarém', director: 'Dr. Henrique Vasconcelos', turns: 0, v: 0, rep: 100, pts: 0, isPlayer: true },
    {
        name: 'Hospital Garcia de Orta (Almada)',
        director: 'Dr. António Silva',
        turns: 0,
        v: 0,
        rep: 90,
        pts: 0,
        perfil: { rep: 90, variacao: 5, eficacia: 0.65 },
    },
    {
        name: 'Hospital de Braga',
        director: 'Dra. Helena Sousa',
        turns: 0,
        v: 0,
        rep: 88,
        pts: 0,
        perfil: { rep: 88, variacao: 5, eficacia: 0.6 },
    },
    {
        name: 'Hospital de Faro',
        director: 'Dr. Jorge Pires',
        turns: 0,
        v: 0,
        rep: 82,
        pts: 0,
        perfil: { rep: 82, variacao: 6, eficacia: 0.45 },
    },
];
