// Testes da liga dinâmica (js/liga.js) e dos indicadores e previsões (js/indicadores.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('a reputação muda a afluência dentro dos limites', () => {
    const j = carregarJogo();
    const r = j.correr('AFLUENCIA.reputacao');
    assert.equal(j.correr(`fatorReputacaoAfluencia(${r.centro})`), 1);
    assert.ok(j.correr('fatorReputacaoAfluencia(100)') > 1);
    assert.ok(j.correr('fatorReputacaoAfluencia(60)') < 1);
    assert.equal(j.correr('fatorReputacaoAfluencia(0)'), r.min);
    assert.equal(j.correr('fatorReputacaoAfluencia(1000)'), r.max);
});

test('má reputação traz menos doentes no mesmo turno', () => {
    const chegadas = (rep) => {
        const j = carregarJogo({ semente: 3 });
        j.correr(`state.reputation = ${rep}`);
        j.correr('prepararTurno(); for (let i = 0; i < 48; i++) processarEntradaDoentes();');
        return j.state.turno.chegadas;
    };
    assert.ok(chegadas(50) < chegadas(100));
});

test('pontos do turno: reputação, bónus de turno eficaz e críticos perdidos', () => {
    const j = carregarJogo();
    const L = j.correr('LIGA');
    assert.equal(j.correr('pontosTurno(95, false)'), 10);
    assert.equal(j.correr('pontosTurno(95, true)'), 10 + L.pontosEficaz);
    assert.equal(j.correr('pontosTurno(95, false, 2)'), 10 - 2 * L.penalCritico);
    assert.equal(j.correr('turnoEficaz(90, 0, 30)'), true);
    assert.equal(j.correr('turnoEficaz(90, 1, 30)'), false);
    assert.equal(j.correr('turnoEficaz(70, 0, 30)'), false);
    assert.equal(j.correr('turnoEficaz(90, 0, TEMPO_META.laranja + 1)'), false);
});

test('jogo novo: todos começam o mês a zeros e os rivais pontuam em cada turno', () => {
    const j = carregarJogo();
    for (const h of j.state.league) assert.equal(h.pts, 0, h.name);
    j.correr('simularTurnoCompleto()');
    for (const h of j.state.league) {
        assert.equal(h.turns, 1, h.name);
        assert.ok(h.pts > 0, h.name);
    }
    assert.equal(j.state.liga.turnoNoMes, 1);
});

test('o fecho do mês dá prémio de receita ao 1º e recomeça a tabela', () => {
    const j = carregarJogo();
    j.correr('state.liga.turnoNoMes = LIGA.turnosPorMes - 1');
    j.correr('state.league.forEach((h) => { h.pts = h.isPlayer ? 999 : 0; })');
    const r = j.correr('processarLiga({ rep: 95, criticosPerdidos: 0, tempoLaranja: 10 })');
    assert.equal(r.fimDeMes.posicao, 1);
    assert.equal(r.fimDeMes.receita, j.correr('LIGA.premio.receita'));
    assert.equal(j.correr('modificador("receita")'), j.correr('LIGA.premio.receita'));
    assert.equal(j.correr('state.modificadores.at(-1).turnos'), j.correr('LIGA.turnosPorMes'));
    assert.equal(j.state.liga.mes, 2);
    assert.equal(j.state.liga.turnoNoMes, 0);
    for (const h of j.state.league) assert.equal(h.pts, 0);
});

test('o último lugar no fecho do mês corta a receita', () => {
    const j = carregarJogo();
    j.correr('state.liga.turnoNoMes = LIGA.turnosPorMes - 1');
    j.correr('state.league.forEach((h) => { h.pts = h.isPlayer ? -999 : 999; })');
    const r = j.correr('processarLiga({ rep: 50, criticosPerdidos: 3, tempoLaranja: 200 })');
    assert.equal(r.fimDeMes.posicao, j.state.league.length);
    assert.equal(j.correr('modificador("receita")'), j.correr('LIGA.castigo.receita'));
});

test('o prémio do mês aplica-se aos turnos do mês seguinte inteiro', () => {
    const j = carregarJogo();
    j.correr('state.liga.turnoNoMes = LIGA.turnosPorMes - 1');
    j.correr('state.league.forEach((h) => { h.pts = h.isPlayer ? 999 : 0; })');
    j.correr('simularTurnoCompleto()'); // fecha o mês
    const turnos = j.correr('LIGA.turnosPorMes');
    for (let t = 0; t < turnos - 1; t++) j.correr('simularTurnoCompleto()');
    assert.ok(
        j.state.modificadores.some((m) => m.origem === 'liga'),
        'ainda ativo no último turno do mês',
    );
    // O jogador fica a meio da tabela no segundo mês, para não ganhar um prémio novo
    j.correr('state.league.forEach((h, i) => { h.pts = h.isPlayer ? 0 : i % 2 ? 999 : -999; })');
    j.correr('simularTurnoCompleto()');
    assert.ok(
        !j.state.modificadores.some((m) => m.origem === 'liga' && m.valor === j.correr('LIGA.premio.receita') && m.turnos > turnos - 1),
    );
});

test('cada turno fica no histórico, que guarda no máximo INDICADORES.maxHistorico', () => {
    const j = carregarJogo();
    const r = j.correr('simularTurnoCompleto()');
    assert.equal(j.state.historico.length, 1);
    const h = j.state.historico[0];
    assert.equal(h.turno, 1);
    assert.equal(h.altas, r.indicadores.altas);
    assert.ok(h.chegadas > 0);
    assert.ok(h.posicao >= 1);
    assert.equal(h.saldo, r.saldoTurno);
    j.correr('for (let i = 0; i < INDICADORES.maxHistorico + 5; i++) state.historico.push({ turno: i })');
    j.correr('simularTurnoCompleto()');
    assert.equal(j.state.historico.length, j.correr('INDICADORES.maxHistorico'));
});

test('a previsão de afluência acerta o intervalo na maioria dos turnos', () => {
    const j = carregarJogo({ semente: 11 });
    let dentro = 0;
    const n = 30;
    for (let t = 0; t < n; t++) {
        const p = j.correr('preverAfluencia()');
        assert.ok(p.min <= p.esperado && p.esperado <= p.max);
        const r = j.correr('simularTurnoCompleto()');
        if (r.indicadores.chegadas >= p.min && r.indicadores.chegadas <= p.max) dentro++;
    }
    assert.ok(dentro >= n * 0.8, `só ${dentro}/${n} turnos dentro do intervalo`);
});

test('a previsão conta com os modificadores de afluência do gabinete', () => {
    const j = carregarJogo();
    const antes = j.correr('preverAfluencia().esperado');
    j.correr("state.modificadores.push({ tipo: 'afluencia', valor: 1.25, turnos: 3, origem: 'teste' })");
    assert.ok(j.correr('preverAfluencia().esperado') > antes * 1.2);
});

test('jogos gravados antigos: liga continua e rivais ganham perfil', () => {
    const j = carregarJogo();
    const s = j.correr(
        "aplicarCompatibilidade({ league: [{ name: 'A', rep: 90, pts: 40, turns: 16 }, { name: 'Eu', rep: 99, pts: 30, turns: 16, isPlayer: true }] })",
    );
    assert.equal(s.liga.turnoNoMes, 16 % j.correr('LIGA.turnosPorMes'));
    assert.equal(s.historico.length, 0);
    assert.equal(s.league[0].perfil.rep, 90);
    assert.equal(s.league[1].perfil, undefined);
});

test('a lista de hospitais tem as 39 ULS e os hospitais em PPP, sem ids repetidos', () => {
    const j = carregarJogo();
    const lista = j.correr('HOSPITAIS_SNS');
    assert.equal(lista.filter((h) => h.tipo === 'ULS').length, 39);
    assert.ok(lista.some((h) => h.tipo === 'PPP'));
    assert.equal(new Set(lista.map((h) => h.id)).size, lista.length);
    const dimensoes = j.correr('LIGA.dimensoes');
    for (const h of lista) assert.ok(dimensoes.includes(h.dimensao), `${h.id}: dimensão ${h.dimensao}`);
});

test('a liga junta o hospital escolhido aos rivais da mesma região', () => {
    const j = carregarJogo();
    const h = j.correr("escolherHospital('braga')");
    assert.equal(j.state.hospitalName, h.nome);
    const liga = j.state.league;
    assert.equal(liga.length, j.correr('LIGA.escadaRivais.length') + 1);
    assert.equal(liga.filter((x) => x.isPlayer).length, 1);
    assert.equal(liga.find((x) => x.isPlayer).name, 'Hospital de Braga');
    assert.ok(liga.filter((x) => !x.isPlayer).every((x) => j.correr(`hospitalPorId('${x.id}').regiao`) === 'Norte'));
    assert.equal(new Set(liga.map((x) => x.id)).size, liga.length);
});

test('uma região pequena completa a liga com hospitais de outras regiões', () => {
    const j = carregarJogo();
    j.correr("escolherHospital('algarve')");
    assert.equal(j.state.league.length, j.correr('LIGA.escadaRivais.length') + 1);
    assert.equal(j.correr("montarLiga('algarve').map((h) => h.id).join()"), j.state.league.map((h) => h.id).join());
});

test('um jogo novo começa no Hospital de Vila Franca de Xira, com a liga da região', () => {
    const j = carregarJogo();
    assert.equal(j.state.hospitalId, 'estuario-tejo');
    assert.equal(j.state.hospitalName, 'Hospital de Vila Franca de Xira');
    assert.equal(j.state.league.find((h) => h.isPlayer).id, 'estuario-tejo');
});

test('jogo gravado sem hospitalId encontra o hospital pelo nome', () => {
    const j = carregarJogo();
    assert.equal(j.correr("aplicarCompatibilidade({ hospitalName: 'Hospital de Faro' }).hospitalId"), 'algarve');
    assert.equal(j.correr("aplicarCompatibilidade({ hospitalName: 'Outro' }).hospitalId"), 'leziria');
});

test('as regiões vizinhas existem na lista de hospitais', () => {
    const j = carregarJogo();
    const regioes = new Set(j.correr('HOSPITAIS_SNS.map((h) => h.regiao)'));
    for (const [r, vizinhas] of Object.entries(j.correr('REGIOES_VIZINHAS'))) {
        assert.ok(regioes.has(r), r);
        for (const v of vizinhas) assert.ok(regioes.has(v), v);
    }
});
