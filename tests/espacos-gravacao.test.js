// Três espaços de gravação: chaves, última gravação e jogos de antes dos espaços.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('um jogo gravado antes dos três espaços aparece no espaço 1', () => {
    const j = carregarJogo();
    assert.equal(j.correr('espacoMaisRecente()'), null);
    j.correr("localStorage.setItem('sns_manager_save', JSON.stringify({ ...state, turnCount: 7 }))");
    assert.equal(j.correr('lerEspaco(1).turnCount'), 7);
    assert.equal(j.correr('espacoMaisRecente()'), 1);
    assert.equal(j.correr('lerEspaco(2)'), null);
});

test('cada espaço grava em separado e a gravação mais recente é a proposta', () => {
    const j = carregarJogo();
    j.correr('espacoAtivo = 1; state.turnCount = 1; salvarJogo(true)');
    j.correr('espacoAtivo = 3; state.turnCount = 3; salvarJogo(true)');
    assert.equal(j.correr('lerEspaco(1).turnCount'), 1);
    assert.equal(j.correr('lerEspaco(3).turnCount'), 3);
    j.correr('localStorage.setItem(chaveEspaco(2), JSON.stringify({ ...state, turnCount: 2, gravadoEm: Date.now() + 1000 }))');
    assert.equal(j.correr('espacoMaisRecente()'), 2);
    j.correr('apagarEspaco(2)');
    assert.equal(j.correr('lerEspaco(2)'), null);
    assert.equal(j.correr('lerEspaco(1).turnCount'), 1);
});

test('uma gravação danificada não conta como vazia nem é proposta', () => {
    const j = carregarJogo();
    j.correr('localStorage.setItem(chaveEspaco(2), \'{"staff":\')');
    assert.equal(j.correr('lerEspaco(2).danificado'), true);
    assert.equal(j.correr('espacoMaisRecente()'), null);
});
