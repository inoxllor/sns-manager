// Testes das regras de cálculo (js/regras.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

function removerPerks(jogo) {
    jogo.correr('state.staff.forEach((s) => { s.perks = []; })');
}

test('sector sem pessoal tem ritmo 0', () => {
    const j = carregarJogo();
    j.correr("state.staff.forEach(s => { if (s.assignedSector === 'amarelo') s.assignedSector = null; })");
    assert.equal(j.ritmoAtendimento('amarelo'), 0);
});

test('ritmo base = 0.5 + nº de profissionais, mais equipamento', () => {
    const j = carregarJogo();
    removerPerks(j);
    assert.equal(j.ritmoAtendimento('amarelo'), 1.5);
    j.correr("state.equipment.push({ id: 1, tipo: 'monitor', sector: 'amarelo' })");
    assert.equal(j.ritmoAtendimento('amarelo'), 2.0);
});

test('perks de ritmo são percentuais e respeitam profissão e sector', () => {
    const j = carregarJogo();
    j.correr("state.staff.find(s => s.assignedSector === 'amarelo').perks = ['decisao_rapida']");
    assert.equal(j.ritmoAtendimento('amarelo'), 1.5 * 1.12);
    j.correr("state.staff.find(s => s.assignedSector === 'amarelo').perks = ['logistica_agil']");
    assert.equal(j.ritmoAtendimento('amarelo'), 1.5);
    j.correr("state.staff.find(s => s.assignedSector === 'verde').perks = ['logistica_agil']");
    assert.equal(j.ritmoAtendimento('verde'), 1.5 * 1.12);
});

test('chefe médico dá +15% nas salas de médicos', () => {
    const j = carregarJogo();
    removerPerks(j);
    j.correr('state.chiefDoctorId = 1');
    assert.ok(Math.abs(j.ritmoAtendimento('laranja') - 1.5 * 1.15) < 1e-9);
    assert.equal(j.ritmoAtendimento('verde'), 1.5);
});

test('camas de observação aumentam a lotação da sala', () => {
    const j = carregarJogo();
    j.correr("state.equipment.push({ id: 1, tipo: 'cama', sector: 'verde' }); recalcularCapacidades()");
    assert.equal(j.state.rooms.verde.max, 22);
});

test('fatorMCDT cresce com técnicos e equipamento', () => {
    const j = carregarJogo();
    removerPerks(j);
    assert.ok(Math.abs(j.fatorMCDT() - 1.1) < 1e-9);
    j.correr("state.equipment.push({ id: 1, tipo: 'imagiologia', sector: 'mcdt' })");
    assert.ok(Math.abs(j.fatorMCDT() - 1.5) < 1e-9);
});

test('perks MCDT só contam para técnicos atribuídos a MCDT', () => {
    const j = carregarJogo();
    j.correr("state.staff.find(s => s.role === 'tecnico').perks = ['diagnostico_preciso']");
    assert.ok(Math.abs(j.fatorMCDT() - 1.3) < 1e-9);
    j.correr("state.staff.find(s => s.role === 'tecnico').assignedSector = 'verde'");
    assert.equal(j.fatorMCDT(), 1);
});
