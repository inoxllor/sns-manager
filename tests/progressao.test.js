// Testes dos desbloqueios progressivos da meta-gestão.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('os sistemas desbloqueiam pela ordem definida após turnos seguros consecutivos', () => {
    const j = carregarJogo();
    const esperados = [
        ['moral', 3],
        ['olheiros', 5],
        ['internato', 8],
        ['imprensa', 10],
    ];
    for (let t = 1; t <= 10; t++) {
        j.correr('state.turnCount++; state.turno.reanimaPerdidos = 0; atualizarProgressaoTurno()');
        for (const [id, limiar] of esperados) assert.equal(j.correr(`sistemaDesbloqueado('${id}')`), t >= limiar, id);
    }
});

test('uma morte na Reanimação reinicia a sequência sem retirar desbloqueios anteriores', () => {
    const j = carregarJogo();
    j.correr('state.progressao.turnosSeguros = 2; state.turno.reanimaPerdidos = 0; atualizarProgressaoTurno()');
    assert.equal(j.correr("sistemaDesbloqueado('moral')"), true);
    j.correr('state.progressao.turnosSeguros = 4; state.turno.reanimaPerdidos = 1; atualizarProgressaoTurno()');
    assert.equal(j.state.progressao.turnosSeguros, 0);
    assert.equal(j.correr("sistemaDesbloqueado('moral')"), true);
    j.correr('state.progressao.turnosSeguros = 4; state.turno.reanimaPerdidos = 0; atualizarProgressaoTurno()');
    assert.equal(j.state.progressao.turnosSeguros, 5);
    assert.equal(j.correr("sistemaDesbloqueado('moral')"), true);
});

test('sistemas avançados permanecem bloqueados antes dos marcos', () => {
    const j = carregarJogo();
    const id = j.state.market[0].id;
    assert.equal(j.correr(`observarCandidato(${id}).motivo`), 'bloqueado');
    assert.equal(j.correr('processarInternato()'), 0);
    assert.equal(j.correr('processarImprensa({ mortes: 5, tempos: {}, saidas: [] }).bloqueada'), true);
});

test('compatibilidade cria progressão para jogos gravados antigos', () => {
    const j = carregarJogo();
    const s = j.correr('aplicarCompatibilidade({})');
    assert.equal(s.progressao.turnosSeguros, 0);
    assert.deepEqual([...s.progressao.desbloqueados], []);
    assert.equal(s.turno.reanimaPerdidos, 0);
});
