// Testes da pausa inteligente perante gargalos críticos.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('não recomenda pausa quando Reanimação e triagem estão abaixo dos limiares', () => {
    const j = carregarJogo();
    assert.equal(j.correr('diagnosticoPausaInteligente()'), null);
});

test('Reanimação cheia desencadeia primeiro a pausa inteligente', () => {
    const j = carregarJogo();
    j.correr('state.rooms.reanima.current = state.rooms.reanima.max; state.flow.admissao = 100');
    const d = j.correr('diagnosticoPausaInteligente()');
    assert.equal(d.zona, 'reanima');
    assert.match(d.motivo, /100%/);
    assert.match(d.acao, /Reanimação/);
});

test('fila de triagem acima de dois passos de capacidade recomenda reforço', () => {
    const j = carregarJogo();
    const limiar = j.correr('Math.max(8, capacidadeTriagem() * 2)');
    j.correr(`state.flow.admissao = ${limiar}; state.flow.triagem = 0`);
    const d = j.correr('diagnosticoPausaInteligente()');
    assert.equal(d.zona, 'triagem');
    assert.match(d.motivo, new RegExp(String(limiar)));
    assert.match(d.acao, /enfermeiro/);
});

test('o alerta da pausa inteligente só pode disparar uma vez por turno', () => {
    const j = carregarJogo();
    j.correr('prepararTurno(); state.turno.pausaInteligenteDisparada = true; state.rooms.reanima.current = state.rooms.reanima.max');
    assert.equal(j.correr('state.turno.pausaInteligenteDisparada'), true);
    assert.equal(j.correr('turnoVazio().pausaInteligenteDisparada'), false);
});

test('jogos gravados antigos recebem o valor por omissão da pausa inteligente', () => {
    const j = carregarJogo();
    j.correr('delete state.turno.pausaInteligenteDisparada; aplicarCompatibilidade(state)');
    assert.equal(j.correr('state.turno.pausaInteligenteDisparada'), false);
});

test('faseDoTurno distingue parado, em curso, em pausa e prorrogação', () => {
    const j = carregarJogo();
    const fase = (s) => j.correr(`faseDoTurno({ ...state, ...${JSON.stringify(s)} })`);
    assert.equal(fase({ shiftRunning: false, pausado: true }), 'parado');
    assert.equal(fase({ shiftRunning: true, pausado: false, shiftMinutes: 60 }), 'curso');
    assert.equal(fase({ shiftRunning: true, pausado: true, shiftMinutes: 60 }), 'pausa');
    assert.equal(fase({ shiftRunning: true, pausado: false, shiftMinutes: 720 }), 'prorrogacao');
});
