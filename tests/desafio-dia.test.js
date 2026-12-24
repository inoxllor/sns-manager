// Testes do desafio do dia (js/desafio-dia.js, data/desafio-dia.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const jogar = (data, antes = '') => {
    const j = carregarJogo({ semente: 5 });
    j.correr(`prepararDesafioDoDia('${data}'); ${antes}`);
    const r = j.simularTurnoCompleto();
    return { j, r, resultado: j.resultadoDoDia(r) };
};

test('os temas têm os campos dos cenários e os surtos cabem no turno', () => {
    const j = carregarJogo();
    const tipos = j.correr('Object.keys(NOME_MODIFICADOR)');
    const temas = j.correr('TEMAS_DIA');
    for (const t of temas) {
        assert.ok(t.nome && t.emoji && t.desc, t.nome);
        for (const m of t.modificadores) assert.ok(tipos.includes(m.tipo), `${t.nome}: ${m.tipo}`);
        for (const s of t.surtos) assert.ok(s.turno === 1 && s.minuto % 15 === 0 && s.minuto < 720 && s.texto, t.nome);
    }
    // Em tantos dias seguidos como temas, saem todos; o mesmo com os hospitais
    const mdc = (a, b) => (b ? mdc(b, a % b) : a);
    assert.equal(mdc(j.correr('DESAFIO_DIA.passoTema'), temas.length), 1);
    assert.equal(mdc(j.correr('DESAFIO_DIA.passoHospital'), j.correr('HOSPITAIS_SNS.length')), 1);
});

test('a mesma data dá o mesmo desafio e, com as mesmas decisões, o mesmo resultado', () => {
    const a = jogar('2027-02-03');
    const b = jogar('2027-02-03');
    assert.equal(a.j.state.hospitalId, b.j.state.hospitalId);
    assert.equal(JSON.stringify(a.resultado), JSON.stringify(b.resultado));
    const c = jogar('2027-02-04');
    assert.notEqual(a.j.correr('state.hospitalId'), c.j.correr('state.hospitalId'));
    assert.notEqual(JSON.stringify(a.resultado), JSON.stringify(c.resultado));
});

test('o desafio dura um turno, acaba com pontuação e não traz histórias nem calendário', () => {
    const { j, r } = jogar('2026-12-25');
    assert.equal(r.cenario.id, 'dia');
    assert.equal(r.cenario.terminado, true);
    assert.equal(r.horaInicio, j.correr("desafioDoDia('2026-12-25').noite") ? 20 : 8);
    assert.equal(r.historias.length, 0);
    assert.equal(j.correr("desafioDoDia('2026-12-24').numero"), 1);
    assert.equal(j.correr("desafioDoDia('2027-01-01').numero"), 9);
});

test('conta a primeira tentativa; as outras são treino', () => {
    const j = carregarJogo();
    const res = (pontos) => `{ pontos: ${pontos}, metas: [true, false, true, true, false], altas: 90, mortes: 1, saldo: -1500 }`;
    assert.equal(j.correr(`registarDesafioDoDia('2027-01-10', ${res(500)})`).treino, false);
    const seg = j.correr(`registarDesafioDoDia('2027-01-10', ${res(700)})`);
    assert.equal(seg.treino, true);
    assert.equal(seg.oficial.pontos, 500);
    assert.equal(seg.melhorTreino, 700);
});

test('a sequência conta dias seguidos, passa meses e só acaba depois de um dia sem jogar', () => {
    const j = carregarJogo();
    const seq = (hoje, dias) => j.correr(`sequenciaDoDia('${hoje}', ${JSON.stringify(Object.fromEntries(dias.map((d) => [d, {}])))})`);
    assert.equal(seq('2027-02-01', ['2027-01-30', '2027-01-31', '2027-02-01']), 3);
    assert.equal(seq('2027-02-02', ['2027-01-31', '2027-02-01']), 2);
    assert.equal(seq('2027-02-03', ['2027-01-31', '2027-02-01']), 0);
    assert.equal(seq('2027-03-29', ['2027-03-27', '2027-03-28', '2027-03-29']), 3); // mudança da hora
});

test('o texto a partilhar tem o resultado, os quadrados e a ligação, sem o nome do jogador', () => {
    const j = carregarJogo();
    j.correr("state.directorName = 'Fulano de Tal'");
    const texto = j.correr(
        "textoPartilhaDoDia('2026-12-25', { pontos: 640, metas: [true, false, true, true, false], altas: 90, mortes: 1, saldo: -1500 }, 3)",
    );
    assert.match(texto, /n\.º 2 \(25\/12\)/);
    assert.match(texto, /🟩🟥🟩🟩🟥 640 pontos/);
    assert.match(texto, /1 morte ·/);
    assert.match(texto, /🔥 3 dias seguidos/);
    assert.match(texto, /https:\/\/inoxllor\.github\.io\/sns-manager\/$/);
    assert.ok(!texto.includes('Fulano'));
});

test('o desafio não se grava em nenhum espaço', () => {
    const j = carregarJogo();
    j.correr("espacoAtivo = null; prepararDesafioDoDia('2027-01-05')");
    assert.equal(j.correr('salvarJogo(true)'), false);
    assert.equal(j.correr('ESPACOS_GRAVACAO.filter((n) => lerEspaco(n)).length'), 0);
});
