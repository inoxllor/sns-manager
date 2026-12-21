// Testes dos objetivos da tutela por época (js/tutela.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('jogo novo começa na época 1 com a confiança inicial e as metas da dimensão do hospital', () => {
    const j = carregarJogo();
    assert.equal(j.state.tutela.epoca, 1);
    assert.equal(j.state.tutela.confianca, 60);
    const metas = j.correr('metasTutela()');
    assert.equal(metas.laranja, 70); // hospital por omissão: médio
    j.correr("escolherHospital(HOSPITAIS_SNS.find((h) => h.dimensao === 'central').id)");
    assert.equal(j.correr('metasTutela().liga'), 2);
});

test('os objetivos acumulam saldo, mortes e tempo dos Laranjas ao longo da época', () => {
    const j = carregarJogo();
    j.correr('processarTutela({ saldo: 1000, mortes: 1, tempoLaranja: 50, fimDeMes: null })');
    j.correr('processarTutela({ saldo: -3000, mortes: 0, tempoLaranja: null, fimDeMes: { posicao: 2 } })');
    const v = j.correr('valoresTutela()');
    assert.equal(v.saldo, -2000);
    assert.equal(v.mortes, 0.5);
    assert.equal(v.laranja, 50);
    assert.equal(v.liga, 2);
    const obj = j.correr('objetivosTutela()');
    assert.equal(obj.find((o) => o.id === 'saldo').cumprido, false);
    assert.equal(obj.find((o) => o.id === 'laranja').cumprido, true);
});

test('fim de época perfeito: prémio, reputação, confiança e metas mais exigentes', () => {
    const j = carregarJogo();
    j.correr('state.reputation = 90; state.tutela.turnoNaEpoca = TUTELA.turnosPorEpoca - 1');
    const orc = j.state.budget;
    const r = j.correr('processarTutela({ saldo: 5000, mortes: 0, tempoLaranja: 40, fimDeMes: { posicao: 1 } })');
    assert.equal(r.fimDeEpoca.cumpridos, 5);
    assert.equal(r.fimDeEpoca.premio, 50000);
    assert.equal(j.state.budget, orc + 50000);
    assert.equal(j.state.reputation, 95);
    assert.equal(j.state.tutela.confianca, 100);
    assert.equal(j.state.tutela.epoca, 2);
    assert.equal(j.state.tutela.turnoNaEpoca, 0);
    assert.equal(j.state.tutela.acumulado.saldo, 0);
    const metas = j.correr('metasTutela()');
    assert.equal(metas.saldo, 15000);
    assert.equal(metas.laranja, 67);
    assert.equal(metas.liga, 3.5);
});

test('duas épocas más seguidas despedem o diretor e o relatório diz porquê', () => {
    const j = carregarJogo();
    j.correr('state.reputation = 90'); // só a reputação fica cumprida na primeira
    const fim = () => {
        j.correr('state.tutela.turnoNaEpoca = TUTELA.turnosPorEpoca - 1');
        return j.correr('processarTutela({ saldo: -90000, mortes: 3, tempoLaranja: 120, fimDeMes: { posicao: 6 } }).fimDeEpoca');
    };
    const e1 = fim();
    assert.equal(e1.cumpridos, 1);
    assert.equal(e1.despedido, false);
    assert.equal(j.state.tutela.confianca, 28); // 60 + 8 − 4 × 10
    j.correr('state.reputation = 40');
    const e2 = fim();
    assert.equal(e2.despedido, true);
    assert.equal(j.state.tutela.despedido, true);
    assert.ok(e2.mensagem.includes('dispensado'));
    assert.equal(e2.objetivos.find((o) => o.id === 'mortes').sentido, 'min');
});

test('o fecho do turno alimenta a tutela; sem gestão a primeira época falha mas não despede', () => {
    const j = carregarJogo({ semente: 1 });
    let fim = null;
    for (let t = 0; t < 56; t++) {
        const r = j.simularTurnoCompleto();
        assert.equal(r.tutela.epoca, 1);
        if (r.tutela.fimDeEpoca) fim = r.tutela.fimDeEpoca;
    }
    assert.ok(fim);
    assert.ok(fim.cumpridos < fim.total);
    assert.equal(fim.despedido, false);
});

test('jogo gravado sem tutela recebe uma época nova', () => {
    const j = carregarJogo();
    const s = j.correr('aplicarCompatibilidade({})');
    assert.equal(s.tutela.epoca, 1);
    assert.equal(s.tutela.despedido, false);
});
