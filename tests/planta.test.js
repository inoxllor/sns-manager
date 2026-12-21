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

test('estadoOperacional mantém o contrato de dados em todos os sectores apresentados na planta', () => {
    const j = carregarJogo();
    const sectores = j.correr('Object.keys(SECTORS)');
    assert.deepEqual(Array.from(sectores), ['triagem', 'reanima', 'laranja', 'amarelo', 'verde', 'mcdt']);

    for (const sectorId of sectores) {
        const op = j.correr(`estadoOperacional('${sectorId}')`);
        const equipaEsperada = j.correr(`state.staff.filter((p) => p.assignedSector === '${sectorId}' && deServico(p)).length`);
        assert.equal(op.sectorId, sectorId);
        assert.equal(op.equipa.length, equipaEsperada);
        assert.ok(Number.isFinite(op.atual));
        assert.ok(Number.isFinite(op.fadigaMedia));
        assert.ok(Number.isFinite(op.ritmo));
        assert.ok(Array.isArray(op.alertas));
        assert.ok([null, 'aviso', 'grave'].includes(op.gravidade));
        assert.ok(op.alertas.every((alerta) => ['aviso', 'grave'].includes(alerta.gravidade)));
    }
});

test('ocupação e capacidade da planta correspondem ao estado agregado do motor', () => {
    const j = carregarJogo();
    j.correr(`
        state.flow.admissao = 3;
        state.flow.triagem = 4;
        state.rooms.reanima.current = 1;
        state.rooms.laranja.current = 2;
        state.rooms.amarelo.current = 5;
        state.rooms.verde.current = 7;
    `);

    assert.equal(j.correr("estadoOperacional('triagem').atual"), 7);
    for (const sala of ['reanima', 'laranja', 'amarelo', 'verde']) {
        const op = j.correr(`estadoOperacional('${sala}')`);
        assert.equal(op.atual, j.state.rooms[sala].current);
        assert.equal(op.max, j.state.rooms[sala].max);
        assert.equal(op.ocupacao, op.atual / op.max);
    }
    assert.equal(j.correr("estadoOperacional('mcdt').atual"), 0);
    assert.equal(j.correr("estadoOperacional('mcdt').max"), null);
});

test('estadoOperacional não altera o estado da simulação ao calcular alertas', () => {
    const j = carregarJogo();
    j.correr(`
        state.staff.forEach((p) => { p.assignedSector = null; });
        state.rooms.reanima.current = state.rooms.reanima.max;
    `);
    const antes = j.correr('JSON.stringify(state)');
    const op = j.correr("estadoOperacional('reanima')");

    assert.equal(op.gravidade, 'grave');
    assert.ok(op.alertas.some((alerta) => /Sem medico/.test(alerta.texto)));
    assert.ok(op.alertas.some((alerta) => alerta.texto === 'Sala cheia'));
    assert.equal(j.correr('JSON.stringify(state)'), antes);
});
