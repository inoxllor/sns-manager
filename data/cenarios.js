// Dados: cenários oficiais (modo de jogo com pontuação e recordes locais).
// Cada cenário dura um número fixo de turnos, com semente fixa (o mesmo desafio para todos),
// modificadores durante o cenário inteiro (tipos de modificador() em js/gabinete.js) e, opcionalmente,
// surtos: doentes que chegam de uma vez num turno e minuto do cenário (reanima e laranja entram
// diretamente nas salas, o resto e o que não couber fica na admissão).
// pesos: multiplicam as penalizações da pontuação (CENARIO_PONTOS em js/config.js).

const CENARIOS = {
    gripe: {
        nome: 'Gripe sazonal',
        emoji: '🤧',
        turnos: 14,
        semente: 2027,
        desc: 'Uma semana de pico gripal: +35% de doentes e enfermarias cheias (−25% de camas de internamento).',
        modificadores: [
            { tipo: 'afluencia', valor: 1.35 },
            { tipo: 'internamento', valor: 0.75 },
        ],
        surtos: [],
    },
    acidente: {
        nome: 'Acidente rodoviário',
        emoji: '🚑',
        turnos: 4,
        semente: 1912,
        desc: 'Acidente com muitas vítimas na autoestrada a meio do 2.º turno: 22 feridos em 15 minutos.',
        modificadores: [],
        surtos: [
            {
                turno: 2,
                minuto: 180,
                reanima: 4,
                laranja: 8,
                admissao: 10,
                texto: '🚑 Acidente rodoviário com muitas vítimas: 22 feridos a chegar (4 críticos, 8 muito urgentes).',
            },
        ],
    },
    auditoria: {
        nome: 'Auditoria da tutela',
        emoji: '🔍',
        turnos: 10,
        semente: 77,
        desc: 'A tutela audita o serviço: −5% de financiamento, cada erro clínico pesa o triplo e os atrasos nos Laranjas pesam o dobro.',
        modificadores: [{ tipo: 'receita', valor: 0.95 }],
        pesos: { erros: 3, atraso: 2 },
        surtos: [],
    },
    greve: {
        nome: 'Greve médica',
        emoji: '✊',
        turnos: 8,
        semente: 404,
        desc: 'Greve com serviços mínimos e falta de especialistas: os médicos rendem 30% menos e os salários sobem 10%.',
        modificadores: [
            { tipo: 'ritmo', valor: 0.7, sector: 'reanima' },
            { tipo: 'ritmo', valor: 0.7, sector: 'laranja' },
            { tipo: 'ritmo', valor: 0.7, sector: 'amarelo' },
            { tipo: 'salarios', valor: 1.1 },
        ],
        surtos: [],
    },
};
