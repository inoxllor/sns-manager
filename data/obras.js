// Dados: obras do hospital (motor em js/obras.js, números gerais em OBRAS_HOSPITAL, js/config.js).
// Pode ser editado à mão ou por outra IA sem tocar na lógica do jogo.
//
// Cada obra: nome, emoji, sector, custo (€), turnos (duração ao ritmo normal), texto,
//   durante e depois: { lugares: macas a mais ou a menos na sala, ritmo: multiplicador do sector,
//                       risco: multiplicador do risco de morte por espera no sector }
const OBRAS_GRANDES = {
    triagem: {
        nome: 'Renovar a triagem',
        emoji: '🚨',
        sector: 'triagem',
        custo: 60000,
        turnos: 6,
        texto: 'Dois gabinetes novos e um balcão onde se ouve o que as pessoas dizem. Até lá, tria-se atrás de um biombo.',
        durante: { ritmo: 0.85 },
        depois: { ritmo: 1.18 },
    },
    consultaRapida: {
        nome: 'Atendimento rápido nos Verdes',
        emoji: '🟢',
        sector: 'verde',
        custo: 35000,
        turnos: 5,
        texto: 'Gabinetes para resolver em dez minutos o que hoje espera três horas.',
        durante: { lugares: -6 },
        depois: { ritmo: 1.25 },
    },
    amarelos: {
        nome: 'Ampliar os Amarelos',
        emoji: '🟡',
        sector: 'amarelo',
        custo: 65000,
        turnos: 8,
        texto: 'Mais seis macas, com cortinas que fecham até ao fim e tomadas em sítios onde fazem falta.',
        durante: { lugares: -3 },
        depois: { lugares: 6, ritmo: 1.12 },
    },
    laranjas: {
        nome: 'Ampliar os Laranjas',
        emoji: '🟠',
        sector: 'laranja',
        custo: 85000,
        turnos: 10,
        texto: 'Mais duas macas monitorizadas e um posto de onde se veem todas.',
        durante: { lugares: -1 },
        depois: { lugares: 2, ritmo: 1.2 },
    },
    viaVerdeAvc: {
        nome: 'Via verde do AVC',
        emoji: '🧠',
        sector: 'laranja',
        custo: 75000,
        turnos: 8,
        texto: 'Um corredor direto da porta à TAC. No AVC, cada minuto conta, e hoje perdem-se vinte à procura do elevador.',
        durante: { ritmo: 0.93 },
        depois: { ritmo: 1.08, risco: 0.5 },
    },
    reanimacao: {
        nome: 'Segunda sala de emergência',
        emoji: '🔴',
        sector: 'reanima',
        custo: 110000,
        turnos: 12,
        texto: 'Mais um lugar na Reanimação e tudo à distância de um braço.',
        durante: { ritmo: 0.9 },
        depois: { lugares: 1, ritmo: 1.1, risco: 0.7 },
    },
};

// Porque é que a obra se atrasou desta vez
const ATRASOS_OBRA = [
    'apareceram azulejos do século XVIII atrás do gesso e veio o Património',
    'o elevador novo chegou com os botões em neerlandês',
    'a tinta era "branco-hospital" e veio "branco-pérola"',
    'o empreiteiro está à espera de uma peça que está à espera de um barco',
    'a planta de 1974 não mencionava aquele cano',
    'a porta nova abre para dentro e o corredor também',
    'faltava um carimbo, e quem carimba está de férias',
];
