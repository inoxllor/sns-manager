// Testes da imprensa e da reputação pública (js/imprensa.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const ctx = (extra = {}) =>
    JSON.stringify({
        mortes: 0,
        tempos: { triagem: 10, reanima: 20, laranja: 40, amarelo: 60, verde: 90 },
        eficaz: false,
        liga: null,
        saidas: [],
        ...extra,
    });

test('mortes fazem notícia má: reputação, menos afluência e conferência de imprensa', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('imprensa'); state.reputation = 80; state.turnCount = 10");
    const r = j.correr(`processarImprensa(${ctx({ mortes: 3 })})`);
    assert.equal(r.noticia.tipo, 'mortes');
    assert.ok(r.noticia.titulo.includes('3 mortes'));
    assert.equal(j.state.reputation, 79);
    assert.ok(Math.abs(j.modificador('afluencia') - 0.97) < 1e-9);
    assert.equal(j.state.imprensa.conferencia.tipo, 'mortes');
    assert.equal(j.state.imprensa.conferencia.prazo, 12);
});

test('a notícia mais importante ganha e a mesma não se repete antes de 6 turnos', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('imprensa'); state.turnCount = 10");
    const tempos = { triagem: 10, reanima: 20, laranja: 120, amarelo: 60, verde: 90 };
    assert.equal(j.correr(`processarImprensa(${ctx({ mortes: 4, tempos })}).noticia.tipo`), 'mortes');
    j.correr('state.turnCount = 11');
    assert.equal(j.correr(`processarImprensa(${ctx({ mortes: 4, tempos })}).noticia.tipo`), 'caos');
    j.correr('state.turnCount = 12');
    assert.equal(j.correr(`processarImprensa(${ctx({ mortes: 4, tempos })}).noticia`), null);
    j.correr('state.turnCount = 16');
    assert.equal(j.correr(`processarImprensa(${ctx({ mortes: 4, tempos })}).noticia.tipo`), 'mortes');
});

test('tempos dentro da meta num turno eficaz e 1.º lugar no mês dão boa imprensa', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('imprensa'); state.reputation = 80; state.turnCount = 10");
    const r = j.correr(`processarImprensa(${ctx({ eficaz: true })})`);
    assert.equal(r.noticia.tipo, 'recorde');
    assert.equal(r.noticia.tom, 'boa');
    assert.equal(j.state.reputation, 81);
    assert.equal(j.state.imprensa.conferencia, null);
    assert.equal(j.correr(`processarImprensa(${ctx({ liga: { fimDeMes: { posicao: 1 } } })}).noticia.tipo`), 'lider');
});

test('responder na conferência aplica os efeitos; sem resposta conta como "recusou comentar"', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('imprensa'); state.reputation = 80; state.turnCount = 10");
    j.correr(`processarImprensa(${ctx({ mortes: 3 })})`); // reputação 79
    const moral = j.state.staff[0].moral ?? 70;
    const confianca = j.state.tutela.confianca;
    const r = j.correr('responderImprensa(1)'); // "faltam meios"
    assert.equal(r.ok, true);
    assert.equal(j.state.reputation, 80);
    assert.equal(j.state.tutela.confianca, confianca - 6);
    assert.equal(j.state.staff[0].moral, moral + 4);
    assert.equal(j.correr('responderImprensa(0).motivo'), 'sem_conferencia');
    // Nova conferência sem resposta
    j.correr('state.turnCount = 20');
    j.correr(`processarImprensa(${ctx({ mortes: 5 })})`); // 79
    j.correr('state.turnCount = 22');
    const e = j.correr(`processarImprensa(${ctx()})`);
    assert.equal(e.conferenciaExpirada, true);
    assert.equal(j.state.reputation, 77);
    assert.equal(j.state.imprensa.conferencia, null);
});

test('o fecho do turno alimenta a imprensa e o jogo gravado recebe-a vazia', () => {
    const j = carregarJogo({ semente: 1 });
    j.correr("state.progressao.desbloqueados.push('imprensa')");
    let noticias = 0;
    for (let t = 0; t < 30; t++) if (j.simularTurnoCompleto().imprensa.noticia) noticias++;
    assert.ok(noticias > 0);
    assert.ok(j.state.imprensa.noticias.length <= 20);
    const s = j.correr('aplicarCompatibilidade({})');
    assert.equal(s.imprensa.conferencia, null);
});
