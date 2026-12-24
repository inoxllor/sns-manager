// Testes do calendário português (js/calendario.js, data/calendario.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('as épocas têm datas, textos e hospitais válidos', () => {
    const j = carregarJogo();
    const hospitais = j.correr('HOSPITAIS_SNS.map((h) => h.id)');
    const zonas = j.correr('ZONAS_HOSPITAIS');
    for (const id of [...zonas.litoral, ...zonas.cidade]) assert.ok(hospitais.includes(id), id);
    const epocas = j.correr('EPOCAS_ANO');
    assert.equal(new Set(epocas.map((e) => e.id)).size, epocas.length);
    for (const e of epocas) {
        assert.ok(e.mes >= 0 && e.mes <= 11 && e.dias[0] >= 0 && e.dias[1] <= 6 && e.dias[0] <= e.dias[1], e.id);
        assert.ok(['dia', 'noite', undefined].includes(e.hora), e.id);
        assert.ok(e.texto && e.conselho && e.emoji, e.id);
        for (const h of e.hospitais || []) assert.ok(hospitais.includes(h), `${e.id}: ${h}`);
        for (const z of Object.keys(e.porZona || {})) assert.ok(['litoral', 'cidade', 'interior'].includes(z), `${e.id}: ${z}`);
    }
    for (let mes = 0; mes < 12; mes++)
        assert.ok(
            epocas.some((e) => e.mes === mes),
            `mês ${mes} sem época`,
        );
});

test('o jogo começa em março e o ano dá a volta', () => {
    const j = carregarJogo();
    assert.equal(j.correr('MESES[mesDoTurno(0)]'), 'março');
    assert.equal(j.correr('MESES[mesDoTurno(13)]'), 'março');
    assert.equal(j.correr('MESES[mesDoTurno(14)]'), 'abril');
    assert.equal(j.correr('MESES[mesDoTurno(14 * 10)]'), 'janeiro');
    assert.equal(j.correr('MESES[mesDoTurno(14 * 12)]'), 'março');
});

test('os Santos Populares só mexem nas noites certas de junho', () => {
    const j = carregarJogo();
    const junho = 14 * 3;
    const ids = (t) => [...j.correr(`epocasDoTurno(${t}).map((e) => e.id)`)];
    assert.ok(ids(junho + 7).includes('santos-populares')); // quinta à noite
    assert.ok(!ids(junho + 6).includes('santos-populares')); // quinta de dia
    assert.ok(j.correr(`fatorCalendario('afluencia', ${junho + 7})`) > 1.1);
});

test('agosto enche o litoral e esvazia as cidades', () => {
    const j = carregarJogo();
    const agosto = 14 * 5;
    const fator = (hospital) => j.correr(`state.hospitalId = '${hospital}'; fatorCalendario('afluencia', ${agosto})`);
    assert.ok(fator('algarve') > 1.1);
    assert.ok(fator('santa-maria') < 0.9);
    assert.ok(fator('guarda') > 1);
});

test('a mistura muda a triagem sem mudar a soma; sem época fica a de sempre', () => {
    const j = carregarJogo();
    j.correr('state.turnCount = 10'); // sábado de março, sem época
    const normais = j.correr('limitesTriagem()');
    [0.08, 0.28, 0.65, 1].forEach((v, i) => {
        assert.ok(Math.abs(normais[i] - v) < 1e-9);
    });
    j.correr("state.turnCount = 14 * 3 + 7; state.hospitalId = 'guarda'");
    const santos = j.correr('limitesTriagem()');
    assert.ok(Math.abs(santos[3] - 1) < 1e-9);
    assert.ok(santos[2] < 0.65, 'mais Verdes');
});

test('a previsão conta com a época e avisa das próximas', () => {
    const j = carregarJogo();
    j.correr('state.turnCount = 10');
    const normal = j.preverAfluencia().fatorCalendario;
    assert.equal(normal, 1);
    const proximas = j.correr('proximasEpocas(14)');
    assert.equal(proximas[0].epoca.id, 'derbi-primavera');
    assert.equal(proximas[0].faltam, 3);
    j.correr('state.turnCount = 13');
    assert.equal(j.preverAfluencia().fatorCalendario, 1.08);
});

test('os cenários não têm calendário e os jogos antigos passam a ter', () => {
    const j = carregarJogo();
    j.correr("state.turnCount = 14 * 3 + 7; iniciarCenario('gripe')");
    assert.equal(j.correr('epocasDoTurno().length'), 0);
    assert.equal(j.correr("fatorCalendario('afluencia')"), 1);
    const antigo = j.correr(
        '(() => { const s = JSON.parse(JSON.stringify(state)); delete s.calendario; return aplicarCompatibilidade(s); })()',
    );
    assert.equal(antigo.calendario.mesInicial, 2);
});

test('mudar de hospital não volta a março', () => {
    const j = carregarJogo();
    j.correr("state.turnCount = 56; mudarDeHospital('sao-joao')");
    assert.equal(j.correr('MESES[mesDoTurno()]'), 'julho');
});
