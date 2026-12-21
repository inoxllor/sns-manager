// Contratos dos sistemas clínicos: fadiga, especialidades, farmácia e MCDT.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('a fadiga reduz progressivamente a qualidade clínica a partir do limiar', () => {
    const j = carregarJogo();
    assert.equal(j.correr("fatorFadiga({ fatigue: 0 })"), 1);
    assert.equal(j.correr("fatorFadiga({ fatigue: FADIGA.limiarDesempenho })"), 1);
    assert.equal(j.correr('fatorFadiga({ fatigue: 100 })'), j.correr('1 - FADIGA.perdaMaxima'));
    assert.ok(j.correr('fatorFadiga({ fatigue: 75 })') < 1);
});

test('a especialidade compatível dá o bónus clínico configurado', () => {
    const j = carregarJogo();
    const resultado = j.correr(
        "(() => { const spec = Object.keys(AFINIDADE_ESPECIALIDADE).find((id) => AFINIDADE_ESPECIALIDADE[id].includes('amarelo')); return { spec, afinidade: temAfinidade({ spec }, 'amarelo'), bonus: EXPERIENCIA.bonusEspecialidade }; })()",
    );
    assert.ok(resultado.spec, 'Deve existir uma especialidade compatível com Amarelo');
    assert.equal(resultado.afinidade, true);
    assert.equal(resultado.bonus, 1.15);
    assert.equal(j.correr("temAfinidade({ spec: 'Sem especialidade' }, 'amarelo')"), false);
});

test('cada doente tratado consome stock farmacêutico segundo a prioridade', () => {
    const j = carregarJogo();
    j.correr("state.upgrades.pharmaStock = 100; consumirFarmacia('reanima')");
    assert.equal(j.state.upgrades.pharmaStock, 99.6);
    j.correr("consumirFarmacia('laranja')");
    assert.equal(j.state.upgrades.pharmaStock, 99.4);
    j.correr("consumirFarmacia('amarelo')");
    assert.equal(j.state.upgrades.pharmaStock, 99.3);
    j.correr("consumirFarmacia('verde')");
    assert.equal(j.state.upgrades.pharmaStock, 99.26);
});

test('stock esgotado aumenta o risco de erro clínico em 50%', () => {
    const j = carregarJogo();
    j.correr("state.staff.forEach((s) => { s.exp = 80; s.fatigue = 0; s.perks = []; s.spec = 'Sem especialidade'; })");
    const normal = j.probabilidadeErro('reanima');
    j.correr('state.upgrades.pharmaStock = 0');
    const esgotado = j.probabilidadeErro('reanima');
    assert.ok(normal > 0);
    assert.ok(Math.abs(esgotado - normal * j.correr('FARMACIA.erroSemStock')) < 1e-9);
});

test('Laboratório rápido e Radiologia digital acrescentam os seus efeitos próprios ao fator MCDT', () => {
    const j = carregarJogo();
    const base = j.fatorMCDT();
    j.correr('state.upgrades.labFast = true');
    const laboratorio = j.fatorMCDT();
    j.correr('state.upgrades.rxDigital = true');
    const ambos = j.fatorMCDT();
    assert.ok(Math.abs(laboratorio - base - j.correr('OBRAS.labFast.mcdt')) < 1e-9);
    assert.ok(Math.abs(ambos - laboratorio - j.correr('OBRAS.rxDigital.mcdt')) < 1e-9);
});

test('a recuperação em serviço reduz fadiga e respeita o limite inferior', () => {
    const j = carregarJogo();
    j.correr("state.staff.forEach((s) => { s.assignedSector = null; s.fatigue = 0.1; }); processarFadiga()");
    assert.ok(j.state.staff.every((s) => s.fatigue === 0));
});
