const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { carregarJogo, RAIZ } = require('../tools/carregar-jogo.js');

function carregarPreferencias() {
    const memoria = new Map();
    const contexto = {
        localStorage: {
            getItem: (chave) => (memoria.has(chave) ? memoria.get(chave) : null),
            setItem: (chave, valor) => memoria.set(chave, String(valor)),
            removeItem: (chave) => memoria.delete(chave),
        },
    };

    vm.createContext(contexto);
    const ficheiro = path.join(RAIZ, 'js/preferencias.js');
    vm.runInContext(fs.readFileSync(ficheiro, 'utf8'), contexto, { filename: ficheiro });

    return { contexto, memoria };
}

test('preferências visuais normalizam valores inválidos', () => {
    const { contexto } = carregarPreferencias();

    assert.deepEqual(
        { ...contexto.normalizarPreferenciasVisuais(null) },
        {
            altoContraste: false,
            movimentoReduzido: false,
            modoCompacto: false,
        },
    );
    assert.deepEqual(
        {
            ...contexto.normalizarPreferenciasVisuais({
                altoContraste: true,
                movimentoReduzido: 1,
                modoCompacto: 'sim',
            }),
        },
        {
            altoContraste: true,
            movimentoReduzido: false,
            modoCompacto: false,
        },
    );
});

test('preferências persistem fora do estado da partida', () => {
    const { contexto, memoria } = carregarPreferencias();
    const jogo = carregarJogo();

    contexto.atualizarPreferenciaVisual('altoContraste', true);
    contexto.atualizarPreferenciaVisual('modoCompacto', true);

    assert.equal(contexto.lerPreferenciasVisuais().altoContraste, true);
    assert.equal(contexto.lerPreferenciasVisuais().modoCompacto, true);
    assert.equal(memoria.has('sns_preferencias_visuais'), true);
    assert.equal(Object.prototype.hasOwnProperty.call(jogo.state, 'altoContraste'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(jogo.state, 'modoCompacto'), false);
});

test('chaves desconhecidas não alteram preferências', () => {
    const { contexto } = carregarPreferencias();

    contexto.atualizarPreferenciaVisual('temaDaPartida', true);

    assert.equal(contexto.lerPreferenciasVisuais().temaDaPartida, undefined);
});
