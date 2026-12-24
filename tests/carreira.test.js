// Testes da carreira do diretor (js/carreira.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

// Fim de época com resultado escolhido: n objetivos cumpridos dos 5 (os primeiros n)
function fimDeEpoca(j, cumpridos, extra = {}) {
    const ids = ['saldo', 'mortes', 'laranja', 'liga', 'reputacao'];
    const objetivos = ids.map((id, i) => ({ id, valor: id === 'liga' ? 3 : id === 'mortes' ? 0.3 : 1, cumprido: i < cumpridos }));
    const fim = { epoca: 1, cumpridos, total: 5, despedido: false, objetivos, ...extra };
    return j.correr(`processarCarreira({ fimDeEpoca: ${JSON.stringify(fim)} })`);
}

test('jogo novo: prestígio inicial e o hospital atual no histórico; os turnos contam', () => {
    const j = carregarJogo({ semente: 1 });
    assert.equal(j.state.carreira.prestigio, 30);
    assert.equal(j.state.carreira.hospitais.length, 1);
    j.simularTurnoCompleto();
    j.simularTurnoCompleto();
    assert.equal(j.state.carreira.turnosTotais, 2);
    assert.equal(j.state.carreira.hospitais[0].turnos, 2);
});

test('escolher outro hospital no menu antes de jogar não deixa uma entrada vazia', () => {
    const j = carregarJogo();
    const id = j.correr("HOSPITAIS_SNS.find((h) => h.dimensao === 'grande').id");
    j.correr(`escolherHospital('${id}')`);
    assert.equal(j.correr('processarCarreira(null)'), null);
    assert.equal(j.state.carreira.hospitais.length, 1);
    assert.equal(j.state.carreira.hospitais[0].id, id);
});

test('época perfeita: prémio, prestígio e propostas de hospitais maiores', () => {
    const j = carregarJogo();
    const r = fimDeEpoca(j, 5);
    assert.ok(r.premios.includes('Época perfeita'));
    assert.equal(j.state.carreira.prestigio, 30 + 5 * 4 + 5);
    assert.equal(r.propostas.length, 2);
    // O hospital por omissão é médio: as propostas são de hospitais grandes
    assert.ok(j.state.carreira.propostas.every((p) => p.dimensao === 'grande'));
    assert.equal(j.state.carreira.hospitais[0].epocas, 1);
});

test('liga e mortes muito boas dão os outros prémios; época fraca não traz propostas', () => {
    const j = carregarJogo();
    const ids = ['saldo', 'mortes', 'laranja', 'liga', 'reputacao'];
    const objetivos = ids.map((id) => ({ id, valor: id === 'liga' ? 1 : id === 'mortes' ? 0 : 1, cumprido: id !== 'saldo' }));
    const r = fimDeEpoca(j, 4, { objetivos });
    assert.deepEqual([...r.premios].sort(), ['Melhor urgência da região', 'Urgência segura']);
    assert.equal(r.propostas.length, 2);
    const k = carregarJogo();
    assert.equal(fimDeEpoca(k, 2).propostas.length, 0);
    assert.equal(k.state.carreira.prestigio, 30 + 2 * 4 - 3 * 3);
});

test('despedido: perde prestígio e recebe propostas de hospitais iguais ou menores', () => {
    const j = carregarJogo();
    const r = fimDeEpoca(j, 1, { despedido: true });
    assert.equal(j.state.carreira.prestigio, Math.max(0, 30 + 4 - 4 * 3 - 15));
    assert.ok(r.propostas.length > 0);
    assert.ok(j.state.carreira.propostas.every((p) => p.dimensao === 'medio'));
    assert.equal(j.state.carreira.hospitais[0].saida, 'despedido');
});

test('aceitar uma proposta recomeça no hospital novo e guarda o diretor e a carreira', () => {
    const j = carregarJogo({ semente: 2 });
    for (let t = 0; t < 3; t++) j.simularTurnoCompleto();
    j.correr("state.directorName = 'Dra. Teste'");
    fimDeEpoca(j, 5);
    const proposta = j.state.carreira.propostas[0];
    const idsAntes = j.state.staff.map((p) => p.id);
    const r = j.correr(`aceitarProposta('${proposta.id}')`);
    assert.equal(r.ok, true);
    assert.equal(j.state.hospitalId, proposta.id);
    assert.equal(j.state.directorName, 'Dra. Teste');
    assert.equal(j.state.turnCount, 0);
    assert.equal(j.state.budget, 700000);
    assert.equal(j.state.tutela.epoca, 1);
    assert.equal(j.state.tutela.confianca, Math.round(60 + j.state.carreira.prestigio * 0.2));
    assert.equal(j.state.carreira.hospitais.length, 2);
    assert.equal(j.state.carreira.hospitais[0].saida, 'saiu');
    assert.equal(j.state.carreira.propostas.length, 0);
    assert.equal(j.state.staff.length, 8);
    assert.ok(j.state.staff.every((p) => p.atributos && !idsAntes.includes(p.id))); // equipa nova
    assert.ok(j.state.league.some((h) => h.isPlayer && h.id === proposta.id));
    // O jogo continua a correr no hospital novo
    j.simularTurnoCompleto();
    assert.equal(j.state.carreira.hospitais[1].turnos, 1);
    assert.equal(j.correr("aceitarProposta('nenhum').motivo"), 'sem_proposta');
});

test('jogo gravado sem carreira recebe-a com o hospital que tinha', () => {
    const j = carregarJogo();
    const s = j.correr("aplicarCompatibilidade({ hospitalId: 'leziria', hospitalName: 'Teste' })");
    assert.equal(s.carreira.prestigio, 30);
    assert.equal(s.carreira.hospitais[0].nome, 'Teste');
});
