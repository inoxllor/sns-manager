// Testes da planta no mapa tático: estado operacional, alertas e obras (js/regras.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('estadoOperacional dá ocupação, equipa e ritmo do sector', () => {
    const j = carregarJogo();
    j.correr('state.rooms.amarelo.current = 6; state.rooms.amarelo.max = 12; state.staff.forEach((s) => { s.fatigue = 20; })');
    const op = j.correr("estadoOperacional('amarelo')");
    assert.equal(op.atual, 6);
    assert.equal(op.ocupacao, 0.5);
    assert.equal(op.equipa.length, 1);
    assert.equal(op.fadigaMedia, 20);
    assert.equal(op.ritmo, j.ritmoAtendimento('amarelo'));
    assert.equal(op.meta, j.correr('TEMPO_META.amarelo'));
    assert.equal(op.gravidade, null);
});

test('sala cheia e sector sem equipa são alertas graves; ocupação alta é aviso', () => {
    const j = carregarJogo();
    j.correr('state.rooms.laranja.current = state.rooms.laranja.max');
    assert.equal(j.correr("estadoOperacional('laranja')").gravidade, 'grave');
    j.correr('state.rooms.amarelo.max = 10; state.rooms.amarelo.current = 9');
    const am = j.correr("estadoOperacional('amarelo')");
    assert.equal(am.gravidade, 'aviso');
    assert.match(am.alertas[0].texto, /90%/);
    j.correr("state.staff.find((s) => s.assignedSector === 'verde').assignedSector = null");
    const verde = j.correr("estadoOperacional('verde')");
    assert.ok(verde.alertas.some((a) => a.gravidade === 'grave' && /Sem auxiliar/.test(a.texto)));
});

test('fadiga alta e tempo acima da meta geram avisos', () => {
    const j = carregarJogo();
    j.correr("state.staff.find((s) => s.assignedSector === 'amarelo').fatigue = 90");
    j.correr('state.turno.espera.amarelo = { minutos: 150 * 4, saidas: 4 }'); // 150 min, meta 120
    const op = j.correr("estadoOperacional('amarelo')");
    assert.ok(op.alertas.some((a) => /risco de baixa/.test(a.texto)));
    assert.ok(op.alertas.some((a) => /fadiga média/.test(a.texto)));
    assert.ok(op.alertas.some((a) => a.gravidade === 'aviso' && /Tempo 150 min/.test(a.texto)));
    j.correr('state.turno.espera.amarelo = { minutos: 300 * 4, saidas: 4 }'); // mais do dobro da meta
    assert.equal(j.correr("estadoOperacional('amarelo')").gravidade, 'grave');
});

test('obras do MCDT custam uma vez e aceleram o fator MCDT', () => {
    const j = carregarJogo();
    const antes = j.fatorMCDT();
    const orcamento = j.state.budget;
    assert.equal(j.correr("comprarObra('labFast')"), true);
    assert.equal(j.state.budget, orcamento - j.correr('OBRAS.labFast.custo'));
    assert.equal(j.state.upgrades.labFast, true);
    assert.ok(Math.abs(j.fatorMCDT() - (antes + j.correr('OBRAS.labFast.mcdt'))) < 1e-9);
    assert.equal(j.correr("comprarObra('labFast')"), false); // já feita
    j.correr('state.budget = 10');
    assert.equal(j.correr("comprarObra('rxDigital')"), false); // sem saldo
    assert.equal(j.correr("comprarObra('inexistente')"), false);
});
