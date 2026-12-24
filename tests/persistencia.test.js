// Testes de compatibilidade com jogos gravados (js/persistencia.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('jogo gravado antigo recebe valores por omissão', () => {
    const j = carregarJogo();
    const antigo = j.correr('aplicarCompatibilidade({ budget: 1 })');
    assert.equal(antigo.equipment.length, 0);
    assert.equal(antigo.equipSeq, 1000);
    assert.equal(antigo.autoAbrirFluxo, false);
    assert.equal(antigo.turno.altas, 0);
});

test('o estado gravado tem valor por omissão para todos os campos', () => {
    // Se este teste falhar, falta acrescentar o campo novo a aplicarCompatibilidade().
    const j = carregarJogo();
    const camposOpcionais = j.correr('Object.keys(aplicarCompatibilidade({}))');
    const conhecidos = new Set([
        ...camposOpcionais,
        // Campos que já existiam na primeira versão gravável do jogo:
        'directorName',
        'selectedAvatar',
        'hospitalName',
        'theme',
        'budget',
        'reputation',
        'turnCount',
        'shiftMinutes',
        'shiftDuration',
        'shiftRunning',
        'speed',
        'timerId',
        'chiefDoctorId',
        'chiefNurseId',
        'strategyDoctors',
        'strategyNurses',
        'staff',
        'market',
        'rooms',
        'flow',
        'upgrades',
        'league',
    ]);
    const emFalta = Object.keys(j.state).filter((k) => !conhecidos.has(k));
    assert.deepEqual(emFalta, []);
});

test('um turno guardado em execução recria o temporizador ao carregar', () => {
    const j = carregarJogo();
    const resultado = j.correr(`(() => {
        const gravado = { shiftRunning: true, timerId: 123, pausado: false };
        const retomar = prepararRetomaTurno(gravado);
        return { retomar, timerId: gravado.timerId, pausado: gravado.pausado };
    })()`);
    assert.equal(resultado.retomar, true);
    assert.equal(resultado.timerId, null);
    assert.equal(resultado.pausado, false);
});

test('um turno terminado não inicia um temporizador ao carregar', () => {
    const j = carregarJogo();
    const resultado = j.correr(`(() => {
        const gravado = { shiftRunning: false, timerId: 123 };
        return prepararRetomaTurno(gravado);
    })()`);
    assert.equal(resultado, false);
});
