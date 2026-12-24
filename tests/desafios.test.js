// Objetivos de turno, desafios e reconhecimento (js/desafios.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const limpo = (v) => JSON.parse(JSON.stringify(v));

// Fecha um turno fictício com o contexto pedido, sem correr a simulação
function fechar(j, { mortes = 0, erros = 0, laranja = 50, saldo = 100, altas = 90, chegadas = 100, fadiga = 20, previsaoMax = 200 } = {}) {
    j.correr(`objetivosDoTurno(); state.turno = turnoVazio();
        Object.assign(state.turno, { criticosPerdidos: ${mortes}, eventosAdversos: ${erros}, altas: ${altas}, chegadas: ${chegadas}, previsaoMax: ${previsaoMax} });
        state.turnCount++`);
    return limpo(
        j.correr(
            `processarDesafios({ tempos: { laranja: ${laranja} }, saldoTurno: ${saldo}, fadigaFimTurno: ${fadiga}, liga: { eficaz: true } })`,
        ),
    );
}

test('há três objetivos por turno, estáveis até o turno acabar, e os rotativos aparecem todos de dia e de noite', () => {
    const j = carregarJogo();
    const a = limpo(j.objetivosDoTurno());
    assert.equal(a.length, 3);
    assert.deepEqual(limpo(j.objetivosDoTurno()), a);
    const vistos = { dia: new Set(), noite: new Set() };
    for (let t = 0; t < 12; t++) {
        vistos[t % 2 ? 'noite' : 'dia'].add(j.objetivosDoTurno()[2].id);
        j.simularTurnoCompleto();
    }
    assert.equal(vistos.dia.size, 3);
    assert.equal(vistos.noite.size, 3);
});

test('a meta parte do habitual à mesma hora e fica dentro dos limites', () => {
    const j = carregarJogo();
    const meta = (laranja) => {
        j.correr(`state.historico = Array.from({ length: 4 }, () => ({ hora: horaInicioTurno(), cenario: null, tempos: { laranja: ${laranja} }, saidas: { laranja: 20 },
            chegadas: 100, altas: 70, internados: 10, saldo: 0, erros: 4, fadiga: 20 })); state.desafios = desafiosVazio()`);
        return Object.fromEntries(limpo(j.objetivosDoTurno()).map((p) => [p.id, p.meta]));
    };
    assert.equal(meta(100).laranja, 95);
    assert.equal(meta(100).escoamento, 82);
    assert.equal(meta(40).laranja, 60); // nunca mais apertada do que a meta clínica
    assert.equal(meta(400).laranja, 120);
});

test('cumprir dá pontos; falhar só penaliza quem escolheu', () => {
    const j = carregarJogo();
    j.correr('state.desafios.pontos = 10');
    let r = fechar(j, { laranja: 50 });
    assert.equal(r.objetivo.cumprido, true);
    assert.equal(r.objetivo.pontos, 3);
    r = fechar(j, { laranja: 500 });
    assert.equal(r.objetivo.escolhido, false);
    assert.equal(r.objetivo.pontos, 0);
    assert.equal(j.escolherObjetivoTurno('laranja').ok, true);
    r = fechar(j, { laranja: 500 });
    assert.equal(r.objetivo.pontos, -1);
    assert.equal(j.state.desafios.escolha, null); // a escolha não passa para o turno seguinte
});

test('não se escolhe a meio do turno nem um objetivo que não foi proposto', () => {
    const j = carregarJogo();
    assert.equal(j.escolherObjetivoTurno('inventado').ok, false);
    j.prepararTurno();
    assert.equal(j.escolherObjetivoTurno('laranja').motivo, 'turno_a_decorrer');
});

test('procura fora do previsto não quebra sequências nem tira pontos, mas o que se cumpre conta', () => {
    const j = carregarJogo();
    fechar(j);
    j.escolherObjetivoTurno('laranja');
    const r = fechar(j, { mortes: 2, laranja: 500, chegadas: 300, previsaoMax: 200, saldo: 50 });
    assert.equal(r.excecional, true);
    assert.equal(r.objetivo.anulado, true);
    assert.equal(r.objetivo.pontos, 0);
    assert.equal(j.state.desafios.sequencias.seguranca, 1);
    assert.equal(j.state.desafios.sequencias.contas, 2);
    // Sem procura excecional a sequência acaba
    assert.deepEqual(fechar(j, { saldo: -1 }).quebradas, [{ id: 'contas', turnos: 2 }]);
});

test('as etapas pagam uma vez e subir de nível abre desafios, dá confiança e não se perde', () => {
    const j = carregarJogo();
    const confianca = j.state.tutela.confianca;
    const etapas = [];
    while (j.state.desafios.nivel === 0) etapas.push(...fechar(j).etapas.map((e) => `${e.id}${e.etapa}`));
    assert.equal(new Set(etapas).size, etapas.length);
    assert.equal(j.state.tutela.confianca, confianca + j.correr('DESAFIOS.confiancaPorNivel'));
    assert.ok(j.correr("desafiosDisponiveis().some((x) => x.id === 'farmacia')"));
    for (let i = 0; i < 40; i++) {
        j.escolherObjetivoTurno('laranja');
        fechar(j, { laranja: 500, mortes: 1, saldo: -1, erros: 9 });
    }
    assert.equal(j.state.desafios.nivel, 1);
    assert.equal(j.state.desafios.pontos, 20);
});

test('não mexe em dinheiro, reputação nem no gerador aleatório', () => {
    const j = carregarJogo({ semente: 5 });
    const antes = [j.state.budget, j.state.reputation];
    fechar(j);
    assert.deepEqual([j.state.budget, j.state.reputation], antes);
    assert.equal(j.aleatorio(), carregarJogo({ semente: 5 }).aleatorio());
});

test('jogos antigos recebem os desafios e acabam o turno em curso sem objetivo', () => {
    const j = carregarJogo();
    j.correr(
        'prepararTurno(); passoSimulacao(); delete state.desafios; delete state.turno.externos; delete state.turno.previsaoMax; aplicarCompatibilidade(state)',
    );
    assert.deepEqual(limpo(j.objetivosDoTurno()), []);
    const r = j.correr('while (state.shiftMinutes < state.shiftDuration) passoSimulacao(); fecharTurno()');
    assert.equal(r.desafios.objetivo, null);
    assert.equal(j.state.desafios.propostas.length, 3);
});

test('mudar de hospital recomeça o reconhecimento', () => {
    const j = carregarJogo();
    j.correr("state.desafios.pontos = 50; state.desafios.nivel = 1; mudarDeHospital('faro')");
    assert.equal(j.correr('(objetivosDoTurno(), state.desafios.pontos)'), 0);
});
