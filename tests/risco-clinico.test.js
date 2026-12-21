// Testes do risco clínico: mortes quando a espera prevista passa a meta (js/simulacao.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('dentro da meta ninguém morre e não se gasta aleatoriedade', () => {
    const j = carregarJogo({ semente: 3 });
    j.correr('prepararTurno(); state.rooms.laranja.current = 1');
    const antes = j.correr('aleatorio()');
    const j2 = carregarJogo({ semente: 3 });
    j2.correr('prepararTurno(); state.rooms.laranja.current = 1; processarRiscoClinico()');
    assert.equal(j2.correr('aleatorio()'), antes); // sequência intacta
    assert.equal(j2.correr('state.turno.criticosPerdidos'), 0);
});

test('o excesso de espera é 0 dentro da meta e tem teto', () => {
    const j = carregarJogo();
    assert.equal(j.correr('excessoEspera(60, 60)'), 0);
    assert.equal(j.correr('excessoEspera(120, 60)'), 1);
    assert.equal(j.correr('excessoEspera(10000, 60)'), j.correr('RISCO_CLINICO.excessoMax'));
});

test('sala sobrelotada e sem ritmo mata, mais nos Laranjas do que nos Verdes', () => {
    const contar = (sala) => {
        const j = carregarJogo({ semente: 1 });
        j.correr(`prepararTurno(); state.staff.forEach((p) => { p.assignedSector = null; }); recalcularCapacidades();
            RISCO_CLINICO.basePorPasso.${sala} *= 50;`);
        let total = 0;
        for (let i = 0; i < 40; i++) {
            j.correr(`state.rooms.${sala}.current = 20; state.turno.criticosPerdidos = 0; processarRiscoClinico()`);
            total += j.correr('state.turno.criticosPerdidos');
        }
        return { total, rep: j.state.reputation };
    };
    const laranja = contar('laranja');
    const verde = contar('verde');
    assert.ok(laranja.total > 0);
    assert.ok(verde.total > 0); // nos Verdes também pode acontecer
    assert.ok(laranja.total > verde.total);
});

test('uma morte conta no turno e custa reputação', () => {
    const j = carregarJogo();
    j.correr("prepararTurno(); state.reputation = 80; state.rooms.amarelo.current = 4; registarMortes(2, 'em teste')");
    assert.equal(j.correr('state.turno.criticosPerdidos'), 2);
    assert.equal(j.state.reputation, 80 - 2 * j.correr('RISCO_CLINICO.reputacao'));
});

test('Amarelos e Verdes têm risco base menor do que Laranjas e Reanimação', () => {
    const j = carregarJogo();
    const b = j.correr('RISCO_CLINICO.basePorPasso');
    assert.ok(b.reanima > b.laranja && b.laranja > b.amarelo && b.amarelo > b.verde && b.verde > 0);
});
