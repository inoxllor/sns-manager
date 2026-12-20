// Testes do comparador de equilíbrio em PRs (tools/comparar-simulacao.js), sem rede nem subprocessos.
const test = require('node:test');
const assert = require('node:assert/strict');
const comp = require('../tools/comparar-simulacao.js');

const TURNOS_A = [
    { altas: 100, internados: 20, mortes: 0, erros: 1, saldo: 500, reputacao: 98, fadiga: 40, baixas: 0, extra: 0 },
    { altas: 120, internados: 25, mortes: 1, erros: 2, saldo: -200, reputacao: 95, fadiga: 60, baixas: 1, extra: 300 },
];

const TURNOS_B = [
    { altas: 110, internados: 20, mortes: 0, erros: 0, saldo: 800, reputacao: 99, fadiga: 35, baixas: 0, extra: 0 },
    { altas: 120, internados: 25, mortes: 0, erros: 1, saldo: -100, reputacao: 97, fadiga: 55, baixas: 0, extra: 100 },
];

test('resumirTurnos soma totais, usa reputação final e fadiga média', () => {
    assert.deepEqual(comp.resumirTurnos(TURNOS_A), {
        altas: 220,
        internados: 45,
        mortes: 1,
        erros: 3,
        saldo: 300,
        reputacao: 95,
        fadiga: 50,
        baixas: 1,
        extra: 300,
    });
    assert.equal(comp.resumirTurnos([]).altas, 0);
});

test('compararResultados deteta ausência de alterações', () => {
    const base = comp.resumirTurnos(TURNOS_A);
    const r = comp.compararResultados([{ semente: 1, base, pr: base }]);
    assert.equal(r.alteradas.length, 0);
    const md = comp.montarComentario(r, { sementes: [1], turnos: 2 });
    assert.ok(md.startsWith(comp.MARCADOR));
    assert.match(md, /Sem alterações/);
});

test('compararResultados calcula deltas e formata comentário com marcador e detalhe por semente', () => {
    const r = comp.compararResultados([
        { semente: 1, base: comp.resumirTurnos(TURNOS_A), pr: comp.resumirTurnos(TURNOS_B) },
        { semente: 7, base: comp.resumirTurnos(TURNOS_A), pr: comp.resumirTurnos(TURNOS_B) },
    ]);
    const saldo = r.linhas.find((l) => l.chave === 'saldo');
    assert.equal(saldo.delta, 400);
    const mortes = r.linhas.find((l) => l.chave === 'mortes');
    assert.equal(mortes.delta, -1);

    const md = comp.montarComentario(r, { sementes: [1, 7], turnos: 2, baseSha: '1111111aaaa', prSha: '2222222bbbb' });
    assert.ok(md.startsWith(comp.MARCADOR));
    assert.match(md, /`1111111` → `2222222`/);
    assert.match(md, /Saldo \(€\) \+€400/);
    assert.match(md, /Mortes -1/);
    assert.match(md, /<details>/);
    assert.match(md, /\| 7 \| €300 \| €700 \| 1→0 \|/);
});

test('analisarSementes usa omissões quando vazio ou inválido', () => {
    assert.deepEqual(comp.analisarSementes(''), comp.SEMENTES_OMISSAO);
    assert.deepEqual(comp.analisarSementes('abc'), comp.SEMENTES_OMISSAO);
    assert.deepEqual(comp.analisarSementes('3, 9, 21'), [3, 9, 21]);
});
