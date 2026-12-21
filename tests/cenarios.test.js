// Testes dos cenários oficiais (js/cenarios.js, data/cenarios.js) e dos recordes (js/persistencia.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('os cenários têm os campos que o motor usa', () => {
    const j = carregarJogo();
    const tipos = new Set(['afluencia', 'ritmo', 'fadiga', 'salarios', 'receita', 'internamento']);
    for (const [id, c] of Object.entries(j.correr('CENARIOS'))) {
        assert.ok(c.nome && c.emoji && c.desc, id);
        assert.ok(Number.isInteger(c.turnos) && c.turnos > 0, id);
        assert.ok(Number.isInteger(c.semente), id);
        for (const m of c.modificadores) assert.ok(tipos.has(m.tipo), `${id}: ${m.tipo}`);
        for (const s of c.surtos) assert.ok(s.turno >= 1 && s.turno <= c.turnos && s.minuto % 15 === 0 && s.minuto <= 720, id);
    }
});

test('um cenário aplica os modificadores durante os seus turnos e acaba com pontuação', () => {
    const j = carregarJogo();
    assert.equal(j.iniciarCenario('gripe'), true);
    assert.ok(Math.abs(j.modificador('afluencia') - 1.35) < 1e-9);
    const turnos = j.correr('CENARIOS.gripe.turnos');
    let r;
    for (let t = 1; t <= turnos; t++) {
        r = j.simularTurnoCompleto();
        assert.equal(r.cenario.jogados, t);
        assert.equal(r.cenario.terminado, t === turnos);
    }
    // A pontuação nunca é negativa; sem gestão pode ficar a 0 (depende da sorte da semente)
    assert.ok(r.cenario.pontuacao.total >= 0);
    assert.ok(r.cenario.pontuacao.parcelas.altas > 0);
    assert.equal(j.correr("state.modificadores.filter((m) => m.origem === 'cenario').length"), 0);
    // Depois do fim, o jogo continua em carreira livre
    assert.equal(j.simularTurnoCompleto().cenario, null);
});

test('o mesmo cenário dá sempre o mesmo resultado (semente fixa)', () => {
    const jogar = () => {
        const j = carregarJogo({ semente: 99 });
        j.iniciarCenario('acidente');
        let r;
        do r = j.simularTurnoCompleto();
        while (!r.cenario.terminado);
        return r.cenario.pontuacao.total;
    };
    assert.equal(jogar(), jogar());
});

test('o surto do acidente chega no turno e minuto marcados', () => {
    const j = carregarJogo();
    j.iniciarCenario('acidente');
    j.correr('state.cenario.jogados = 1; prepararTurno(); state.shiftMinutes = 180');
    j.correr('state.rooms.reanima.current = 0; state.rooms.laranja.current = 0; state.flow.admissao = 0');
    assert.equal(j.processarCenario(), 22);
    assert.equal(j.correr('state.rooms.reanima.current'), 2); // só há 2 lugares: os outros 2 ficam na admissão
    assert.equal(j.correr('state.rooms.laranja.current'), 6);
    assert.equal(j.correr('state.flow.admissao'), 10 + 2 + 2);
    j.correr('state.shiftMinutes = 195');
    assert.equal(j.processarCenario(), 0);
});

test('a pontuação soma volume e reputação e desconta mortes, erros e atrasos com os pesos', () => {
    const j = carregarJogo();
    const totais = { altas: 100, internados: 10, mortes: 1, erros: 2, baixas: 1, saldo: 5000, atrasoLaranja: 40 };
    const p = j.pontuacaoCenario(totais, 90, {});
    assert.deepEqual(
        { ...p.parcelas },
        { altas: 100, internados: 20, reputacao: 450, saldo: 10, mortes: -40, erros: -10, baixas: -15, atraso: -4 },
    );
    assert.equal(p.total, 511);
    const auditoria = j.pontuacaoCenario(totais, 90, { erros: 3, atraso: 2 });
    assert.equal(auditoria.parcelas.erros, -30);
    assert.equal(auditoria.parcelas.atraso, -8);
});

test('recordes: guarda os 5 melhores por cenário e devolve a posição', () => {
    const j = carregarJogo();
    for (const pontos of [100, 300, 200, 50, 400]) j.registarRecorde('greve', { pontos, diretor: 'X', hospital: 'Y', data: 'hoje' });
    assert.equal(j.registarRecorde('greve', { pontos: 250, diretor: 'Z', hospital: 'Y', data: 'hoje' }), 3);
    assert.equal(j.registarRecorde('greve', { pontos: 10, diretor: 'Z', hospital: 'Y', data: 'hoje' }), null);
    const lista = j.lerRecordes().greve;
    assert.deepEqual(
        Array.from(lista, (r) => r.pontos),
        [400, 300, 250, 200, 100],
    );
    assert.deepEqual(j.lerRecordes().gripe, undefined);
});

test('jogos gravados sem cenário ficam em carreira livre', () => {
    const j = carregarJogo();
    assert.equal(j.correr('aplicarCompatibilidade({}).cenario'), null);
});
