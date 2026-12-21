const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('preferências visuais normalizam valores inválidos', () => {
    const j = carregarJogo();

    assert.deepEqual(
        { ...j.correr('normalizarPreferenciasVisuais(null)') },
        {
            altoContraste: false,
            movimentoReduzido: false,
            modoCompacto: false,
        },
    );
    assert.deepEqual(
        {
            ...j.correr('normalizarPreferenciasVisuais({altoContraste:true,movimentoReduzido:1,modoCompacto:"sim"})'),
        },
        {
            altoContraste: true,
            movimentoReduzido: false,
            modoCompacto: false,
        },
    );
});

test('preferências persistem fora do estado da partida', () => {
    const j = carregarJogo();

    j.correr('atualizarPreferenciaVisual("altoContraste",true)');
    j.correr('atualizarPreferenciaVisual("modoCompacto",true)');

    assert.equal(j.correr('lerPreferenciasVisuais().altoContraste'), true);
    assert.equal(j.correr('lerPreferenciasVisuais().modoCompacto'), true);
    assert.equal(Object.hasOwn(j.state, 'altoContraste'), false);
    assert.equal(Object.hasOwn(j.state, 'modoCompacto'), false);
});

test('chaves desconhecidas não alteram preferências', () => {
    const j = carregarJogo();

    j.correr('atualizarPreferenciaVisual("temaDaPartida",true)');
    assert.equal(j.correr('lerPreferenciasVisuais().temaDaPartida'), undefined);
});
