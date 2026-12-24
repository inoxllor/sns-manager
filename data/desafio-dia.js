// Dados: temas do desafio do dia (motor em js/desafio-dia.js, ecrã em js/desafio-dia-ui.js, números em DESAFIO_DIA).
// Cada dia calha um tema, sempre o mesmo para toda a gente. Formato dos cenários (data/cenarios.js) com um só turno, mais:
// A pressão, a urgência já cheia e a falta de tarefeiros automáticos são comuns a todos (DESAFIO_DIA).
//   noite: true começa às 20:00; orcamento: dinheiro com que se começa (por omissão DESAFIO_DIA.orcamento).
// Pode acrescentar-se temas no fim. Mudar a ordem muda o tema dos dias já jogados.

const TEMAS_DIA = [
    {
        nome: 'Segunda-feira',
        emoji: '☕',
        desc: 'Toda a gente guardou as dores do fim de semana para hoje: +25% de doentes.',
        modificadores: [{ tipo: 'afluencia', valor: 1.25 }],
        surtos: [],
    },
    {
        nome: 'Excursão ao arroz de pato',
        emoji: '🦆',
        desc: 'Ao meio-dia, um autocarro de reformados para à porta. O almoço caiu mal.',
        modificadores: [],
        surtos: [
            {
                turno: 1,
                minuto: 240,
                laranja: 3,
                admissao: 17,
                texto: '🦆 Chegou a excursão: 20 pessoas a jurar que foi do arroz de pato.',
            },
        ],
    },
    {
        nome: 'Noite de dérbi',
        emoji: '⚽',
        noite: true,
        desc: 'Jogo grande às nove. Até lá, sossego. Depois, golos, foguetes e tornozelos.',
        modificadores: [{ tipo: 'afluencia', valor: 1.1 }],
        surtos: [
            {
                turno: 1,
                minuto: 165,
                reanima: 1,
                laranja: 4,
                admissao: 13,
                texto: '⚽ Acabou o jogo: 18 adeptos de uma vez, das duas cores.',
            },
        ],
    },
    {
        nome: 'Meia equipa constipada',
        emoji: '🤧',
        desc: 'Vieram trabalhar na mesma, mas devagar: ritmo −12% e mais cansaço.',
        modificadores: [
            { tipo: 'ritmo', valor: 0.88 },
            { tipo: 'fadiga', valor: 1.15 },
        ],
        surtos: [],
    },
    {
        nome: 'Não há camas',
        emoji: '🛏️',
        desc: 'As enfermarias estão cheias: −40% de camas de internamento. Quem não sobe, fica.',
        modificadores: [{ tipo: 'internamento', valor: 0.6 }],
        surtos: [],
    },
    {
        nome: 'Nevoeiro na A1',
        emoji: '🌫️',
        desc: 'Choque em cadeia logo pela manhã. Tens hora e meia para te preparares.',
        modificadores: [],
        surtos: [
            {
                turno: 1,
                minuto: 90,
                reanima: 2,
                laranja: 6,
                admissao: 8,
                texto: '🌫️ Choque em cadeia na A1: 16 feridos a chegar, 2 críticos.',
            },
        ],
    },
    {
        nome: 'Orçamento de mercearia',
        emoji: '🪙',
        desc: 'As Finanças congelaram a conta: começas com pouco dinheiro e menos 10% de receita.',
        orcamento: 15000,
        modificadores: [{ tipo: 'receita', valor: 0.9 }],
        surtos: [],
    },
    {
        nome: 'Visita da ministra',
        emoji: '🎩',
        desc: 'Está tudo a ver: os erros pesam o triplo na pontuação e os atrasos nos Laranjas o dobro.',
        modificadores: [],
        pesos: { erros: 3, atraso: 2 },
        surtos: [],
    },
    {
        nome: 'Festa da aldeia',
        emoji: '🎆',
        noite: true,
        desc: 'Noite de arraial e bailarico: +30% de doentes, quase todos bem-dispostos.',
        modificadores: [{ tipo: 'afluencia', valor: 1.3 }],
        surtos: [],
    },
    {
        nome: 'Ar condicionado avariado',
        emoji: '🥵',
        desc: 'Trinta e quatro graus na sala de pessoal: a equipa cansa-se 35% mais depressa.',
        modificadores: [{ tipo: 'fadiga', valor: 1.35 }],
        surtos: [],
    },
    {
        nome: 'Dia calmo, disse ele',
        emoji: '🤫',
        desc: 'Alguém disse em voz alta que hoje estava calmo. −20% de doentes, por enquanto.',
        modificadores: [{ tipo: 'afluencia', valor: 0.8 }],
        surtos: [
            {
                turno: 1,
                minuto: 360,
                reanima: 2,
                laranja: 5,
                admissao: 12,
                texto: '🤫 Quem disse que estava calmo? 19 doentes a chegar ao mesmo tempo.',
            },
        ],
    },
    {
        nome: 'Fundos europeus',
        emoji: '💶',
        desc: 'Chegaram €150 000 e têm de se gastar hoje. Os doentes também souberam: +35%.',
        orcamento: 150000,
        modificadores: [{ tipo: 'afluencia', valor: 1.35 }],
        surtos: [],
    },
    {
        nome: 'Congresso de médicos',
        emoji: '🏝️',
        desc: 'Os especialistas estão no Algarve, a trabalhar. Reanimação e Laranjas a 85%.',
        modificadores: [
            { tipo: 'ritmo', valor: 0.85, sector: 'reanima' },
            { tipo: 'ritmo', valor: 0.85, sector: 'laranja' },
        ],
        surtos: [],
    },
];

// As cinco metas do desafio, iguais todos os dias: são os quadrados do resultado que se partilha.
// valor(r) lê os indicadores do turno (js/indicadores.js).
const METAS_DIA = [
    { emoji: '🕊️', nome: 'Ninguém morreu', cumprida: (i) => i.criticosPerdidos === 0 },
    { emoji: '🟠', nome: 'Laranjas em 25 minutos ou menos', cumprida: (i) => (i.tempos.laranja ?? 0) <= 25 },
    { emoji: '🚪', nome: '90% dos doentes tratados', cumprida: (i) => i.chegadas > 0 && (i.altas + i.internados) / i.chegadas >= 0.9 },
    { emoji: '🩹', nome: 'Três eventos adversos ou menos', cumprida: (i) => i.erros <= 3 },
    { emoji: '💶', nome: 'Saldo de €5 000 ou mais', cumprida: (i) => i.saldo >= 5000 },
];
