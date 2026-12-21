// Testes dos atributos, evolução e formação dos profissionais (js/profissionais.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('a equipa inicial e os candidatos têm 4 atributos de 1 a 20 e potencial', () => {
    const j = carregarJogo();
    j.correr('renovarMercado()');
    const todos = [...j.state.staff, ...j.state.market];
    assert.ok(todos.length > 8);
    for (const p of todos) {
        for (const nome of ['tecnica', 'rapidez', 'equipa', 'resistencia']) {
            assert.ok(p.atributos[nome] >= 1 && p.atributos[nome] <= 20, `${p.name} ${nome}`);
        }
        assert.ok(p.potencial >= j.somaAtributos(p), p.name);
    }
});

test('os atributos gerados não gastam números aleatórios e repetem-se para o mesmo id', () => {
    const j = carregarJogo();
    const a = j.correr("gerarAtributos({ id: 321, role: 'medico', exp: 80 })");
    const b = j.correr("gerarAtributos({ id: 321, role: 'medico', exp: 80 })");
    assert.deepEqual(a, b);
    const antes = j.correr('aleatorio()');
    const k = carregarJogo();
    k.correr("gerarAtributos({ id: 321, role: 'medico', exp: 80 })");
    assert.equal(k.correr('aleatorio()'), antes);
});

test('técnica e rapidez mudam o rendimento; a referência rende como antes', () => {
    const j = carregarJogo();
    j.correr("state.staff.forEach((s) => { s.perks = []; s.exp = 80; s.spec = 'Sem especialidade'; })");
    const id = j.correr("state.staff.find((s) => s.assignedSector === 'amarelo').id");
    const p = `state.staff.find((s) => s.id === ${id})`;
    j.correr(`${p}.atributos = { tecnica: 12, rapidez: 12, equipa: 12, resistencia: 12 }`);
    assert.equal(j.ritmoAtendimento('amarelo'), 1.5);
    j.correr(`${p}.atributos.rapidez = 17`); // +10%
    assert.ok(Math.abs(j.ritmoAtendimento('amarelo') - 1.6) < 1e-9);
    j.correr(`${p}.atributos.tecnica = 7`); // −10% de qualidade
    assert.ok(Math.abs(j.ritmoAtendimento('amarelo') - (0.5 + 0.9 * 1.1)) < 1e-9);
    assert.ok(Math.abs(j.correr(`qualidadeProfissional(${p}, 'amarelo')`) - 0.9) < 1e-9);
});

test('trabalho em equipa só conta com duas ou mais pessoas no sector', () => {
    const j = carregarJogo();
    assert.equal(j.correr('fatorEquipaSector([{ atributos: { equipa: 20 } }])'), 1);
    const f = j.correr('fatorEquipaSector([{ atributos: { equipa: 16 } }, { atributos: { equipa: 14 } }])');
    assert.ok(Math.abs(f - 1.03) < 1e-9);
});

test('resistência alta reduz a fadiga ganha em serviço', () => {
    const j = carregarJogo();
    j.correr('state.staff.forEach((s) => { s.perks = []; s.atributos = { tecnica: 12, rapidez: 12, equipa: 12, resistencia: 12 }; })');
    j.correr("state.staff.find((s) => s.role === 'auxiliar').atributos.resistencia = 17; processarFadiga()");
    assert.equal(j.state.staff.find((s) => s.role === 'auxiliar').fatigue, 0.9); // 1 × (1 − 5 × 0,03) = 0,85 → 0,9
    assert.equal(j.state.staff.find((s) => s.role === 'medico' && s.assignedSector === 'reanima').fatigue, 1);
});

test('as horas de serviço fazem evoluir o atributo mais baixo até ao potencial', () => {
    const j = carregarJogo();
    const p = j.state.staff[0];
    j.correr(
        `{ const p = state.staff[0]; p.atributos = { tecnica: 15, rapidez: 10, equipa: 12, resistencia: 12 }; p.potencial = 50; p.progresso = 54; p.horasTrabalhadas = 12; p.exp = 80; }`,
    );
    const m = j.correr('evoluirProfissionais()');
    assert.equal(m.length, 1);
    assert.equal(m[0].atributo, 'rapidez');
    assert.equal(j.state.staff[0].atributos.rapidez, 11);
    assert.equal(j.state.staff[0].progresso, 6);
    assert.equal(j.state.staff[0].exp, 81);
    // No potencial (soma 50) já não sobe atributos, mas continua a ganhar experiência
    j.correr('{ const p = state.staff[0]; p.atributos.rapidez = 11; p.potencial = 50; p.progresso = 59; p.horasTrabalhadas = 2; }');
    assert.equal(j.correr('evoluirProfissionais()').length, 0);
    assert.equal(j.state.staff[0].exp, 82);
    assert.ok(p);
});

test('ao fim de semanas de serviço a equipa melhora (relatório do turno traz as melhorias)', () => {
    const j = carregarJogo({ semente: 3 });
    const somaInicial = j.state.staff.reduce((t, p) => t + j.somaAtributos(p), 0);
    let melhorias = 0;
    for (let t = 0; t < 28; t++) melhorias += j.simularTurnoCompleto().evolucoes.length;
    const somaFinal = j.correr('state.staff.filter((p) => !p.tarefeiro && p.id <= 8)').reduce((t, p) => t + j.somaAtributos(p), 0);
    assert.ok(melhorias > 0);
    assert.ok(somaFinal > somaInicial);
});

test('formação: paga, sobe 1 ponto e só se repete passada uma semana', () => {
    const j = carregarJogo();
    const id = j.state.staff[0].id;
    const antes = j.state.staff[0].atributos.equipa;
    const orc = j.state.budget;
    const r = j.correr(`formarProfissional(${id}, 'equipa')`);
    assert.equal(r.ok, true);
    assert.equal(j.state.staff[0].atributos.equipa, antes + 1);
    assert.equal(j.state.budget, orc - r.custo);
    assert.equal(r.custo, 600 + antes * 90);
    assert.equal(j.correr(`formarProfissional(${id}, 'tecnica')`).motivo, 'recente');
    j.correr('state.turnCount += 14');
    assert.equal(j.correr(`formarProfissional(${id}, 'tecnica')`).ok, true);
    j.correr(`state.turnCount += 14; state.staff[0].atributos.rapidez = 20`);
    assert.equal(j.correr(`formarProfissional(${id}, 'rapidez')`).motivo, 'maximo');
    j.correr('state.budget = 0');
    assert.equal(j.correr(`formarProfissional(${id}, 'tecnica')`).motivo, 'orcamento');
});

test('jogo gravado sem atributos recebe-os ao carregar, e os dados iniciais não mudam com o jogo', () => {
    const j = carregarJogo();
    const s = j.correr(
        "aplicarCompatibilidade({ staff: [{ id: 9, role: 'enfermeiro', exp: 70 }], market: [{ id: 300, role: 'tecnico', exp: 60 }] })",
    );
    assert.ok(s.staff[0].atributos.tecnica >= 1);
    assert.equal(s.staff[0].progresso, 0);
    assert.ok(s.market[0].potencial > 0);
    j.correr('state.staff[0].atributos.tecnica = 1');
    assert.notEqual(j.correr('STAFF_INICIAL[0].atributos.tecnica'), 1);
});
