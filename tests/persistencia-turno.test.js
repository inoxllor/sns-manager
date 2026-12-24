// Testes de persistência do estado operacional do turno.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('a gravação nunca persiste o identificador do temporizador do browser', () => {
    const j = carregarJogo();
    j.correr('state.shiftRunning = true; state.shiftMinutes = 180; state.timerId = 12345; salvarJogo()');
    const guardado = j.correr("JSON.parse(localStorage.getItem('sns_manager_save'))");
    assert.equal(guardado.shiftRunning, true);
    assert.equal(guardado.shiftMinutes, 180);
    assert.equal(guardado.timerId, null);
});

test('a retoma de um turno em curso limpa o timer antigo e respeita a pausa gravada', () => {
    const j = carregarJogo();
    const retomar = j.correr(
        'const s = { shiftRunning: true, timerId: 12345, pausado: true }; const r = prepararRetomaTurno(s); ({ r, timerId: s.timerId, pausado: s.pausado })',
    );
    assert.deepEqual({ ...retomar }, { r: true, timerId: null, pausado: true });
});

test('um jogo entre turnos não tenta retomar um temporizador', () => {
    const j = carregarJogo();
    const retomar = j.correr(
        'const s = { shiftRunning: false, timerId: 12345, pausado: true }; const r = prepararRetomaTurno(s); ({ r, timerId: s.timerId, pausado: s.pausado })',
    );
    assert.deepEqual({ ...retomar }, { r: false, timerId: null, pausado: false });
});
