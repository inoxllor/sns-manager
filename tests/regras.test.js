// Testes das regras de cálculo (js/regras.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

// Sem perks e com atributos de referência (rendimento neutro, js/profissionais.js)
function removerPerks(jogo) {
    jogo.correr('state.staff.forEach((s) => { s.perks = []; delete s.atributos; })');
}

test('sector sem pessoal tem ritmo 0', () => {
    const j = carregarJogo();
    j.correr("state.staff.forEach(s => { if (s.assignedSector === 'amarelo') s.assignedSector = null; })");
    assert.equal(j.ritmoAtendimento('amarelo'), 0);
});

test('ritmo = 0.5 + rendimento de cada profissional, mais equipamento', () => {
    const j = carregarJogo();
    removerPerks(j);
    // Profissional de referência: exp 80, sem afinidade com a sala, descansado → rende 1.0
    j.correr("{ const m = state.staff.find(s => s.assignedSector === 'amarelo'); m.exp = 80; m.spec = 'Sem especialidade'; }");
    assert.equal(j.ritmoAtendimento('amarelo'), 1.5);
    j.correr("state.equipment.push({ id: 1, tipo: 'monitor', sector: 'amarelo' })");
    assert.equal(j.ritmoAtendimento('amarelo'), 2.0);
});

test('perks de ritmo multiplicam o rendimento de quem os tem e respeitam profissão e sector', () => {
    const j = carregarJogo();
    removerPerks(j);
    j.correr(
        "state.staff.filter(s => ['amarelo', 'verde'].includes(s.assignedSector)).forEach(s => { s.exp = 80; s.spec = 'Sem especialidade'; })",
    );
    const verdeBase = j.ritmoAtendimento('verde');
    j.correr("state.staff.find(s => s.assignedSector === 'amarelo').perks = ['decisao_rapida']");
    assert.ok(Math.abs(j.ritmoAtendimento('amarelo') - (0.5 + 1.12)) < 1e-9);
    j.correr("state.staff.find(s => s.assignedSector === 'amarelo').perks = ['logistica_agil']");
    assert.equal(j.ritmoAtendimento('amarelo'), 1.5); // perk de auxiliar não serve a médico
    j.correr("state.staff.find(s => s.assignedSector === 'verde').perks = ['logistica_agil']");
    assert.ok(Math.abs(j.ritmoAtendimento('verde') - (verdeBase + 0.12)) < 1e-9);
});

test('chefe médico dá +15% nas salas de médicos', () => {
    const j = carregarJogo();
    removerPerks(j);
    const semChefe = j.ritmoAtendimento('laranja');
    const verde = j.ritmoAtendimento('verde');
    j.correr('state.chiefDoctorId = 1');
    assert.ok(Math.abs(j.ritmoAtendimento('laranja') - semChefe * 1.15) < 1e-9);
    assert.equal(j.ritmoAtendimento('verde'), verde); // auxiliares: sem bónus
});

test('camas de observação aumentam a lotação da sala', () => {
    const j = carregarJogo();
    j.correr("state.equipment.push({ id: 1, tipo: 'cama', sector: 'verde' }); recalcularCapacidades()");
    assert.equal(j.state.rooms.verde.max, 22);
});

test('fatorMCDT cresce com técnicos e equipamento', () => {
    const j = carregarJogo();
    removerPerks(j);
    j.correr("{ const t = state.staff.find(s => s.role === 'tecnico'); t.exp = 80; t.spec = 'Sem especialidade'; }");
    assert.ok(Math.abs(j.fatorMCDT() - 1.1) < 1e-9);
    j.correr("state.equipment.push({ id: 1, tipo: 'imagiologia', sector: 'mcdt' })");
    assert.ok(Math.abs(j.fatorMCDT() - 1.5) < 1e-9);
});

test('perks MCDT só contam para técnicos atribuídos a MCDT', () => {
    const j = carregarJogo();
    j.correr(
        "{ const t = state.staff.find(s => s.role === 'tecnico'); t.exp = 80; t.spec = 'Sem especialidade'; t.perks = ['diagnostico_preciso']; delete t.atributos; }",
    );
    assert.ok(Math.abs(j.fatorMCDT() - 1.3) < 1e-9);
    j.correr("state.staff.find(s => s.role === 'tecnico').assignedSector = 'verde'");
    assert.equal(j.fatorMCDT(), 1);
});
