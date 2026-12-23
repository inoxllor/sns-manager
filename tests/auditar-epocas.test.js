// Testes da auditoria de épocas completas, sem executar simulações longas.
const test = require('node:test');
const assert = require('node:assert/strict');
const auditoria = require('../tools/auditar-epocas.js');
const fs = require('node:fs');
const path = require('node:path');

const LINHAS = [
    {
        altas: 100,
        internados: 20,
        saldo: 500,
        mortes: 0,
        erros: 1,
        tLaranja: 40,
        eficaz: true,
        posicaoLiga: 2,
        mcdtAvaliados: 10,
        mcdtPedidos: 10,
        mcdtConcluidos: 8,
        mcdtFila: 1,
        mcdtEmCurso: 1,
        objetivosCumpridos: null,
        confiancaTutela: 60,
        despedido: false,
        staffFinal: 12,
        baixas: 0,
    },
    {
        altas: 120,
        internados: 25,
        saldo: -200,
        mortes: 1,
        erros: 2,
        tLaranja: 60,
        eficaz: false,
        posicaoLiga: 4,
        mcdtAvaliados: 20,
        mcdtPedidos: 20,
        mcdtConcluidos: 18,
        mcdtFila: 1,
        mcdtEmCurso: 0,
        objetivosCumpridos: 3,
        confiancaTutela: 55,
        despedido: false,
        staffFinal: 11,
        baixas: 1,
    },
];

test('resumirEpoca agrega 56-turnos sem perder taxas, médias e estado final', () => {
    const r = auditoria.resumirEpoca(LINHAS);
    assert.equal(r.turnos, 2);
    assert.equal(r.altas, 220);
    assert.equal(r.internados, 45);
    assert.equal(r.saldo, 300);
    assert.equal(r.saldoPorTurno, 150);
    assert.equal(r.mortes, 1);
    assert.equal(r.mortesPorTurno, 0.5);
    assert.equal(r.tempoLaranja, 50);
    assert.equal(r.eficazes, 1);
    assert.equal(r.eficacia, 50);
    assert.equal(r.posicaoLiga, 3);
    assert.equal(r.mcdtPedidos, 20);
    assert.equal(r.taxaMcdt, 90);
    assert.equal(r.mcdtPendentes, 1);
    assert.equal(r.objetivosCumpridos, 3);
    assert.equal(r.staffFinal, 11);
    assert.equal(r.baixas, 1);
});

test('resumirEpoca rejeita uma época sem turnos', () => {
    assert.throws(() => auditoria.resumirEpoca([]), /não devolveu turnos/);
});

test('analisarSementes remove duplicados e ignora valores inválidos', () => {
    assert.deepEqual(auditoria.analisarSementes('1, 7, 7, x, 42'), [1, 7, 42]);
    assert.deepEqual(auditoria.analisarSementes(''), [1, 7, 42]);
});

test('detetarDominancia só declara vencedor sem compromissos entre métricas', () => {
    const base = { mortesPorTurno: 1, saldoPorTurno: -100, tempoLaranja: 80, eficacia: 30, taxaMcdt: 80 };
    const melhor = { mortesPorTurno: 0.8, saldoPorTurno: 100, tempoLaranja: 60, eficacia: 40, taxaMcdt: 90 };
    assert.match(auditoria.detetarDominancia(base, melhor), /Escala automática domina/);
    assert.match(auditoria.detetarDominancia(melhor, base), /Sem gestão domina/);
    assert.match(auditoria.detetarDominancia(base, { ...melhor, saldoPorTurno: -200 }), /Não há dominância clara/);
});

test('avaliarRegressoes assinala mortalidade, saldo e eficácia acima dos limiares', () => {
    const bom = {
        mortesPorTurno: 0.2,
        saldoPorTurno: 1000,
        tempoLaranja: 40,
        eficacia: 70,
        taxaMcdt: 95,
        objetivosCumpridos: 4,
        posicaoLiga: 2,
        despedidoPct: 0,
    };
    const mau = { ...bom, mortesPorTurno: 0.4, saldoPorTurno: 0, eficacia: 60 };
    const comparacoes = {
        semGestao: { base: bom, pr: mau },
        escalaAuto: { base: bom, pr: bom },
    };
    const problemas = auditoria.avaliarRegressoes(comparacoes);
    assert.equal(problemas.length, 3);
    assert.ok(problemas.some((p) => p.metrica === 'Mortes médias por turno'));
    assert.ok(problemas.some((p) => p.metrica === 'Saldo médio por turno'));
    assert.ok(problemas.some((p) => p.metrica === 'Turnos eficazes'));
});

test('montarRelatorio identifica sementes, duração e alertas', () => {
    const resumo = auditoria.mediaResumos([auditoria.resumirEpoca(LINHAS)]);
    const comparacoes = {
        semGestao: { base: resumo, pr: resumo },
        escalaAuto: { base: resumo, pr: resumo },
    };
    const texto = auditoria.montarRelatorio(comparacoes, [1, 7, 42], 56, []);
    assert.match(texto, /épocas completas/);
    assert.match(texto, /56 turnos/);
    assert.match(texto, /1, 7, 42/);
    assert.match(texto, /Sem regressões acima dos limiares/);
});

test('o gate compara épocas completas em três sementes e duas políticas', () => {
    const workflow = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'equilibrio-epocas.yml'), 'utf8');
    assert.equal(auditoria.TURNOS_EPOCA, 56);
    assert.deepEqual(
        auditoria.ESTRATEGIAS.map((e) => e.id),
        ['semGestao', 'escalaAuto'],
    );
    assert.match(workflow, /--turnos 56/);
    assert.match(workflow, /--sementes 1,7,42/);
    assert.match(workflow, /--bloquear-regressao/);
    assert.match(workflow, /--base-dir _base --pr-dir \./);
});

test('a taxa MCDT usa pedidos reais e não admissões avaliadas sem exame', () => {
    const linhas = [
        {
            mcdtAvaliados: 100,
            mcdtConcluidos: 8,
            mcdtFila: 1,
            mcdtEmCurso: 1,
        },
    ];
    const r = auditoria.resumirEpoca(linhas);
    assert.equal(r.mcdtPedidos, 10);
    assert.equal(r.taxaMcdt, 80);
});
