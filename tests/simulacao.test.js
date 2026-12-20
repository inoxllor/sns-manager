// Testes do motor de simulação (js/simulacao.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('a mesma semente dá exatamente o mesmo resultado', () => {
    const a = carregarJogo({ semente: 42 });
    const b = carregarJogo({ semente: 42 });
    for (let i = 0; i < 3; i++) {
        assert.equal(JSON.stringify(a.simularTurnoCompleto()), JSON.stringify(b.simularTurnoCompleto()));
    }
    assert.equal(JSON.stringify(a.state), JSON.stringify(b.state));
});

test('um turno completo dura pelo menos 48 passos e fecha o turno', () => {
    const j = carregarJogo({ semente: 1 });
    const r = j.simularTurnoCompleto();
    assert.ok(r.passos >= 48);
    assert.equal(j.state.turnCount, 1);
    assert.equal(j.state.shiftRunning, false);
    assert.equal(j.state.shiftMinutes, 0);
    assert.equal(j.state.rooms.reanima.current, 0);
    assert.equal(j.state.rooms.laranja.current, 0);
});

test('as contas do turno batem certo com a tesouraria', () => {
    const j = carregarJogo({ semente: 2 });
    const antes = j.state.budget;
    const r = j.simularTurnoCompleto();
    assert.equal(r.saldoTurno, r.receitaTotal - r.custosTotal);
    assert.equal(j.state.budget, antes + r.saldoTurno);
    assert.equal(
        r.totalSalarios,
        j.state.staff.reduce((a, s) => a + s.salary, 0),
    );
});

test('reanimação sem médico acaba por perder doentes críticos', () => {
    const j = carregarJogo({ semente: 3 });
    j.correr("state.staff.forEach(s => { if (s.assignedSector === 'reanima') s.assignedSector = null; })");
    let mortes = 0;
    for (let i = 0; i < 5; i++) {
        j.simularTurnoCompleto();
        mortes += j.state.turno.criticosPerdidos;
    }
    assert.ok(mortes > 0);
    assert.ok(j.logs.some((l) => l.msg.includes('desfecho fatal')));
});

test('fadiga base sobe 2 por passo e 1 para médicos em rotação', () => {
    const j = carregarJogo();
    j.correr("state.staff.forEach((s) => { s.perks = []; }); state.strategyDoctors = 'rotativo'; processarFadiga()");
    const medico = j.state.staff.find((s) => s.role === 'medico');
    const aux = j.state.staff.find((s) => s.role === 'auxiliar');
    assert.equal(medico.fatigue, 1);
    assert.equal(aux.fatigue, 2);
});

test('perks de fadiga reduzem o aumento sem o tornar negativo', () => {
    const j = carregarJogo();
    j.correr(
        "state.staff.forEach((s) => { s.perks = []; }); state.staff.find((s) => s.role === 'medico').perks = ['resiliencia']; processarFadiga()",
    );
    const medico = j.state.staff.find((s) => s.role === 'medico');
    const aux = j.state.staff.find((s) => s.role === 'auxiliar');
    assert.equal(medico.fatigue, 1);
    assert.equal(aux.fatigue, 2);
});

test('reputação fica sempre entre 0 e 100', () => {
    const j = carregarJogo({ semente: 9 });
    for (let i = 0; i < 10; i++) {
        j.simularTurnoCompleto();
        assert.ok(j.state.reputation >= 0 && j.state.reputation <= 100);
    }
});

test('os doentes nas salas nunca passam a lotação', () => {
    const j = carregarJogo({ semente: 4 });
    j.correr('prepararTurno()');
    for (let i = 0; i < 48; i++) {
        j.passoSimulacao();
        for (const sala of ['reanima', 'laranja', 'amarelo', 'verde']) {
            const r = j.state.rooms[sala];
            assert.ok(r.current >= 0 && r.current <= r.max, `${sala}: ${r.current}/${r.max}`);
        }
    }
});
