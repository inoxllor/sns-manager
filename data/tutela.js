// Objetivos da tutela por época (js/tutela.js; números em TUTELA, js/config.js).
// sentido 'min': o valor tem de ficar igual ou abaixo da meta; 'max': igual ou acima.
const OBJETIVOS_TUTELA = [
    {
        id: 'saldo',
        emoji: '💶',
        nome: 'Saldo da época',
        sentido: 'max',
        unidade: '€',
        texto: 'Contas equilibradas: saldo acumulado na época',
    },
    { id: 'mortes', emoji: '🕯️', nome: 'Mortes por turno', sentido: 'min', unidade: '', texto: 'Média de mortes por turno' },
    { id: 'laranja', emoji: '🟠', nome: 'Tempo nos Laranjas', sentido: 'min', unidade: 'min', texto: 'Tempo médio dos doentes Laranja' },
    { id: 'liga', emoji: '🏆', nome: 'Lugar na Liga SNS', sentido: 'min', unidade: 'º', texto: 'Lugar médio nos meses da época' },
    { id: 'reputacao', emoji: '⭐', nome: 'Reputação', sentido: 'max', unidade: '%', texto: 'Reputação no fim da época' },
];

// Mensagens do conselho de administração no fim da época, pela fração de objetivos cumpridos
const MENSAGENS_TUTELA = {
    todos: 'O conselho de administração felicita a direção: todos os objetivos cumpridos. As metas da próxima época vão ser mais exigentes.',
    maioria: 'O conselho de administração reconhece o trabalho, mas espera melhor em alguns indicadores.',
    minoria: 'O conselho de administração está preocupado com os resultados e vai acompanhar a urgência de perto.',
    despedido: 'O conselho de administração perdeu a confiança na direção clínica. Está dispensado(a) de funções.',
};

// Prémios do diretor no fim de cada época (js/carreira.js). condicao recebe o resultado da época (fecharEpoca).
const PREMIOS_CARREIRA = [
    { id: 'perfeita', emoji: '🏆', titulo: 'Época perfeita', condicao: (f) => f.cumpridos === f.total },
    {
        id: 'regiao',
        emoji: '🥇',
        titulo: 'Melhor urgência da região',
        condicao: (f) => ((f.objetivos || []).find((o) => o.id === 'liga')?.valor ?? 99) <= 1.5,
    },
    {
        id: 'segura',
        emoji: '🕊️',
        titulo: 'Urgência segura',
        condicao: (f) => ((f.objetivos || []).find((o) => o.id === 'mortes')?.valor ?? 99) <= 0.1,
    },
];
