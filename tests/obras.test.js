// Testes das obras do hospital (js/obras.js, data/obras.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('cada obra tem sector, custo, duração e troca: perde durante, ganha depois', () => {
    const j = carregarJogo();
    const sectores = j.correr('Object.keys(SECTORS)');
    for (const [id, o] of Object.entries(j.correr('OBRAS_GRANDES'))) {
        assert.ok(sectores.includes(o.sector) && o.custo > 0 && o.turnos >= 3 && o.nome && o.texto, id);
        assert.ok((o.durante.lugares ?? 0) < 0 || (o.durante.ritmo ?? 1) < 1, `${id}: durante`);
        assert.ok((o.depois.lugares ?? 0) > 0 || (o.depois.ritmo ?? 1) > 1, `${id}: depois`);
    }
});

test('a obra paga-se à cabeça, tira lugares e no fim acrescenta-os', () => {
    const j = carregarJogo();
    const antes = j.state.budget;
    assert.equal(j.correr("iniciarObra('amarelos', 'acelerada')").ok, true);
    const { custo, turnos } = j.correr("orcamentoObra('amarelos', 'acelerada')");
    assert.equal(j.state.budget, antes - custo);
    assert.equal(j.state.rooms.amarelo.max, 9);
    let r;
    for (let i = 0; i < turnos; i++) r = j.simularTurnoCompleto();
    assert.equal(r.obra.concluida, true);
    assert.equal(j.state.obras.emCurso, null);
    assert.equal(j.state.rooms.amarelo.max, 18);
});

test('uma obra de cada vez, só entre turnos, com saldo e sem repetir', () => {
    const j = carregarJogo();
    j.correr('state.shiftRunning = true');
    assert.equal(j.correr("iniciarObra('triagem')").motivo, 'turno_a_decorrer');
    j.correr('state.shiftRunning = false; state.budget = 100');
    assert.equal(j.correr("iniciarObra('triagem')").motivo, 'saldo');
    j.correr('state.budget = 500000');
    assert.equal(j.correr("iniciarObra('triagem')").ok, true);
    assert.equal(j.correr("iniciarObra('laranjas')").motivo, 'outra_em_curso');
    j.correr("state.obras = { emCurso: null, feitas: ['triagem'] }");
    assert.equal(j.correr("iniciarObra('triagem')").motivo, 'feita');
    assert.equal(j.correr("iniciarObra('nada')").motivo, 'invalida');
});

test('quem estava nas macas que saem volta à fila, ninguém desaparece', () => {
    const j = carregarJogo();
    j.correr('state.rooms.verde.current = 20; state.flow.triagem = 1');
    j.correr("iniciarObra('consultaRapida')");
    assert.equal(j.state.rooms.verde.max, 14);
    assert.equal(j.state.rooms.verde.current, 14);
    assert.equal(j.state.flow.triagem, 7);
});

test('ritmo e risco mudam só no sector da obra', () => {
    const j = carregarJogo();
    j.correr("state.obras.feitas = ['viaVerdeAvc']");
    assert.ok(j.correr("fatorObras('ritmo', 'laranja')") > 1);
    assert.ok(j.correr("fatorObras('risco', 'laranja')") < 1);
    assert.equal(j.correr("fatorObras('ritmo', 'amarelo')"), 1);
});

test('ao ritmo normal há atrasos, com limite; também de noite não há', () => {
    let atrasos = 0;
    for (let s = 1; s <= 12; s++) {
        for (const modo of ['normal', 'acelerada']) {
            const j = carregarJogo({ semente: s });
            j.correr(`iniciarObra('reanimacao', '${modo}')`);
            let turnos = 0;
            while (j.state.obras.emCurso && turnos < 40) {
                const r = j.correr('avancarObra()');
                if (r.atraso) atrasos++;
                turnos++;
            }
            assert.ok(turnos <= 12 + 3, `${turnos} turnos`);
            if (modo === 'acelerada') assert.equal(turnos, 8);
        }
    }
    assert.ok(atrasos >= 3, `${atrasos} atrasos`);
});

test('jogos antigos ficam sem obras e mudar de hospital deixa-as para trás', () => {
    const j = carregarJogo();
    const s = j.correr('(() => { const s = JSON.parse(JSON.stringify(state)); delete s.obras; return aplicarCompatibilidade(s); })()');
    assert.equal(s.obras.emCurso, null);
    j.correr("state.obras.feitas = ['laranjas']; mudarDeHospital('sao-joao')");
    assert.equal(j.state.obras.feitas.length, 0);
});
