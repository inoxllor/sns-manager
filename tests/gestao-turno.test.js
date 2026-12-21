// Testes da separação entre operações durante o turno e meta-gestão entre turnos.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('mercado, gabinete e escalas ficam bloqueados durante o turno; mapa e alocação continuam disponíveis', () => {
    const j = carregarJogo();
    for (const id of ['mercado', 'gabinete', 'lideranca']) assert.equal(j.correr(`tabBloqueadaDuranteTurno('${id}', true)`), true, id);
    for (const id of ['tactical', 'simulacao', 'alocacao', 'ranking'])
        assert.equal(j.correr(`tabBloqueadaDuranteTurno('${id}', true)`), false, id);
    assert.equal(j.correr("tabBloqueadaDuranteTurno('mercado', false)"), false);
});

test('a alta explica o desfecho e não repete o mesmo aviso a cada doente', () => {
    const j = carregarJogo();
    j.correr("registarAlta('verde'); registarAlta('verde')");
    const avisos = j.logs.filter((l) => l.msg.includes('Alta em Verdes'));
    assert.equal(avisos.length, 1);
    assert.match(avisos[0].msg, /estabilizado e sem indicação de internamento/);
    assert.equal(j.state.turno.altas, 2);
});

test('o aviso de transferência de cama é único por turno', () => {
    const j = carregarJogo();
    j.correr("avisarDesfechoTurno('cama-transferida', 'Vaga libertada'); avisarDesfechoTurno('cama-transferida', 'Vaga libertada')");
    assert.equal(j.logs.filter((l) => l.msg === 'Vaga libertada').length, 1);
});

test('jogos gravados antigos recebem o registo de avisos de desfecho', () => {
    const j = carregarJogo();
    const s = j.correr('aplicarCompatibilidade({ turno: {} })');
    assert.deepEqual({ ...s.turno.desfechosAvisados }, {});
});
