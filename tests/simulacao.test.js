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
    // Laranjas já estabilizados à espera de cama não seguram o turno
    assert.equal(j.state.rooms.laranja.current, j.state.internamento.aguardam.laranja);
});

test('as contas do turno batem certo com a tesouraria', () => {
    const j = carregarJogo({ semente: 2 });
    const antes = j.state.budget;
    const previsto = j.correr('custoPrevistoTurno()'); // salários da escala + tarefeiros automáticos
    const r = j.simularTurnoCompleto();
    assert.equal(r.saldoTurno, r.receitaTotal - r.custosTotal);
    assert.equal(j.state.budget, antes + r.saldoTurno);
    assert.ok(Math.abs(r.totalSalarios - previsto) <= 2, `${r.totalSalarios} vs ${previsto}`);
});

test('reanimação sem médico acaba por perder doentes críticos', () => {
    const j = carregarJogo({ semente: 3 });
    // Sem tarefeiros automáticos, que cobririam a Reanimação
    j.correr("state.tarefeirosAuto = false; state.staff.forEach(s => { if (s.assignedSector === 'reanima') s.assignedSector = null; })");
    let mortes = 0;
    for (let i = 0; i < 5; i++) {
        j.simularTurnoCompleto();
        mortes += j.state.turno.criticosPerdidos;
    }
    assert.ok(mortes > 0);
    assert.ok(j.logs.some((l) => l.msg.includes('desfecho fatal')));
});

test('fadiga sobe 1 por passo no modo padrão, 0.6 no rotativo e 1.6 no intensivo', () => {
    const j = carregarJogo();
    j.correr(
        "state.staff.forEach((s) => { s.perks = []; delete s.atributos; }); state.strategyDoctors = 'rotativo'; state.strategyNurses = 'intensivo'; processarFadiga()",
    );
    const medico = j.state.staff.find((s) => s.role === 'medico');
    const enf = j.state.staff.find((s) => s.role === 'enfermeiro');
    const aux = j.state.staff.find((s) => s.role === 'auxiliar');
    assert.equal(medico.fatigue, 0.6);
    assert.equal(enf.fatigue, 1.6);
    assert.equal(aux.fatigue, 1);
});

test('perks de fadiga reduzem 20% a fadiga ganha em serviço, mas não o descanso', () => {
    const j = carregarJogo();
    j.correr(
        "state.staff.forEach((s) => { s.perks = []; delete s.atributos; }); state.staff.find((s) => s.role === 'medico' && s.assignedSector).perks = ['resiliencia']; processarFadiga()",
    );
    const medico = j.state.staff.find((s) => s.role === 'medico' && s.assignedSector);
    assert.equal(medico.fatigue, 0.8);
    j.correr(
        "{ const m = state.staff.find((s) => s.perks.includes('resiliencia')); m.assignedSector = null; m.fatigue = 10; processarFadiga(); }",
    );
    assert.equal(medico.fatigue, 9.7); // 10 − 0,35 (descanso igual com ou sem perk)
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
