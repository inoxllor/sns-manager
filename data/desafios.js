// Objetivos de turno, desafios e níveis de reconhecimento do hospital (motor em js/desafios.js, números em DESAFIOS, js/config.js).

// Objetivos de turno. A meta parte do habitual do hospital à mesma hora (passo na direção certa), dentro de [min, max].
// valor(c): resultado do turno, a partir do contexto de contextoDesafios(); null = sem dados, não conta.
const OBJETIVOS_TURNO = {
    laranja: {
        area: 'clinica',
        emoji: '🟠',
        sentido: 'min',
        unidade: 'min',
        texto: (m) => `Laranjas em ${m} min ou menos`,
        dica: 'Médicos nos Laranjas, exames rápidos e camas de internamento.',
        valor: (c) => c.tempoLaranja,
    },
    escoamento: {
        area: 'eficiencia',
        emoji: '🚪',
        sentido: 'max',
        unidade: '%',
        texto: (m) => `Tratar pelo menos ${m}% de quem chega`,
        dica: 'Mais lugares ocupados nas salas onde a fila cresce.',
        valor: (c) => (c.chegadas ? Math.round((c.atendidos / c.chegadas) * 100) : null),
    },
    saldo: {
        area: 'financas',
        emoji: '💶',
        sentido: 'max',
        unidade: '€',
        texto: (m) => (m < 0 ? `Não perder mais de €${(-m).toLocaleString('pt-PT')}` : `Saldo de €${m.toLocaleString('pt-PT')} ou mais`),
        dica: 'Menos horas extra, tarefeiros, erros e esperas por cama.',
        valor: (c) => c.saldo,
    },
    erros: {
        area: 'clinica',
        emoji: '🩹',
        sentido: 'min',
        unidade: '',
        texto: (m) => `No máximo ${m} eventos adversos`,
        dica: 'Equipa descansada e experiente, farmácia com stock.',
        valor: (c) => c.erros,
    },
    fadiga: {
        area: 'equipa',
        emoji: '😴',
        sentido: 'min',
        unidade: '%',
        texto: (m) => `Acabar o turno com a fadiga até ${m}%`,
        dica: 'Folgas na escala e trocas a meio do turno.',
        valor: (c) => c.fadiga,
    },
};
// Os dois primeiros aparecem sempre; o terceiro roda
const OBJETIVOS_FIXOS = ['laranja', 'escoamento'];
const OBJETIVOS_ROTATIVOS = ['saldo', 'erros', 'fadiga'];

// Desafios: turnos seguidos a cumprir a condição, em três etapas. desde: nível de reconhecimento em que aparecem.
// cumpre(c): true, false ou null (sem dados: não conta nem quebra a sequência)
const DESAFIOS_HOSPITAL = [
    { id: 'seguranca', emoji: '🕊️', nome: 'Sem mortes', etapas: [2, 5, 10], desde: 0, cumpre: (c) => c.mortes === 0 },
    {
        id: 'laranjas',
        emoji: '🟠',
        nome: 'Laranjas dentro da meta',
        etapas: [2, 5, 10],
        desde: 0,
        cumpre: (c) => (c.tempoLaranja === null ? null : c.tempoLaranja <= TEMPO_META.laranja),
    },
    { id: 'contas', emoji: '💶', nome: 'Contas positivas', etapas: [2, 4, 8], desde: 0, cumpre: (c) => c.saldo >= 0 },
    { id: 'farmacia', emoji: '💊', nome: 'Farmácia nunca esgotada', etapas: [4, 10, 20], desde: 1, cumpre: (c) => !c.semFarmacia },
    { id: 'qualidade', emoji: '🩹', nome: 'Até 3 eventos adversos', etapas: [2, 5, 10], desde: 1, cumpre: (c) => c.erros <= 3 },
    { id: 'eficaz', emoji: '🏆', nome: 'Turnos eficazes na Liga', etapas: [3, 6, 12], desde: 2, cumpre: (c) => c.eficaz },
];
const NOME_ETAPA = ['Bronze', 'Prata', 'Ouro'];

// Reconhecimento do hospital: pontos necessários para cada nível
const NIVEIS_RECONHECIMENTO = [
    { pontos: 0, emoji: '🏥', nome: 'Urgência em avaliação' },
    { pontos: 20, emoji: '🥉', nome: 'Urgência reconhecida' },
    { pontos: 70, emoji: '🥈', nome: 'Urgência de referência' },
    { pontos: 170, emoji: '🥇', nome: 'Centro de excelência' },
];

const NOME_SISTEMA = {
    moral: 'Gestão da moral e conversas individuais',
    olheiros: 'Olheiros e relatórios de recrutamento',
    internato: 'Internato médico',
    imprensa: 'Imprensa e comunicação pública',
};
