// Carrega o motor do jogo (data/ + js/ sem interface) num contexto isolado do Node,
// sem browser. Usado pelos testes (tests/) e por tools/simular.js.

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.join(__dirname, '..');

// Ficheiros do motor, pela ordem em que o sns-manager.html os carrega.
const FICHEIROS_MOTOR = [
    'data/pessoal.js',
    'data/hospitais.js',
    'data/equipamentos.js',
    'data/eventos.js',
    'data/assuntos.js',
    'data/cenarios.js',
    'data/desafio-dia.js',
    'data/tutela.js',
    'data/desafios.js',
    'data/imprensa.js',
    'data/doentes.js',
    'data/crises.js',
    'data/calendario.js',
    'data/obras.js',
    'data/rede.js',
    'data/conquistas.js',
    'js/config.js',
    'js/estado.js',
    'js/rng.js',
    'js/profissionais.js',
    'js/moral.js',
    'js/mercado.js',
    'js/internos.js',
    'js/regras.js',
    'js/mcdt.js',
    'js/gabinete.js',
    'js/escalas.js',
    'js/liga.js',
    'js/indicadores.js',
    'js/cenarios.js',
    'js/desafio-dia.js',
    'js/tutela.js',
    'js/imprensa.js',
    'js/historias.js',
    'js/rede.js',
    'js/conquistas.js',
    'js/calendario.js',
    'js/obras.js',
    'js/carreira.js',
    'js/alertas.js',
    'js/relatorio.js',
    'js/desafios.js',
    'js/simulacao.js',
    'js/persistencia.js',
];

/**
 * Devolve um jogo novo: { state, logs, toasts, correr(codigo), ...funções globais }.
 * @param {{semente?: number}} [opcoes] semente para resultados reprodutíveis (por omissão 1)
 */
function carregarJogo(opcoes = {}) {
    const logs = [];
    const toasts = [];
    const memoria = new Map();
    const contexto = {
        console,
        logConsole: (msg, tipo = '') => logs.push({ msg, tipo }),
        mostrarToast: (msg) => toasts.push(msg),
        atualizarUI: () => {},
        localStorage: {
            getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
            setItem: (k, v) => memoria.set(k, String(v)),
            removeItem: (k) => memoria.delete(k),
        },
    };
    vm.createContext(contexto);
    for (const f of FICHEIROS_MOTOR) {
        const ficheiro = path.join(RAIZ, f);
        vm.runInContext(fs.readFileSync(ficheiro, 'utf8'), contexto, { filename: ficheiro });
    }
    const correr = (codigo) => vm.runInContext(codigo, contexto);
    correr(`definirSemente(${Number(opcoes.semente ?? 1)})`);
    correr(`state.historias.semente = ${Number(opcoes.semente ?? 1)}`);
    // `state` e as constantes são declarações léxicas: só acessíveis via correr()
    return new Proxy(
        {
            logs,
            toasts,
            correr,
            get state() {
                return correr('state');
            },
        },
        {
            get(alvo, k) {
                if (k in alvo) return alvo[k];
                if (typeof k !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(k)) return undefined;
                return k in contexto ? contexto[k] : correr(`typeof ${k} !== 'undefined' ? ${k} : undefined`);
            },
        },
    );
}

module.exports = { carregarJogo, FICHEIROS_MOTOR, RAIZ };
