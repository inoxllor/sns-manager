const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo');

test('todos os profissionais têm perks compatíveis com o seu papel', () => {
    const jogo = carregarJogo();
    for (const p of [...jogo.state.staff, ...jogo.state.market]) {
        assert.ok(Array.isArray(p.perks));
        for (const id of p.perks) {
            const perk = jogo.correr('PERKS[' + JSON.stringify(id) + ']');
            assert.ok(perk, 'perk desconhecido: ' + id);
            assert.ok(perk.papeis.includes(p.role), id + ' incompatível com ' + p.role);
        }
    }
});

test('perks de triagem, MCDT e resiliência afectam o motor', () => {
    const jogo = carregarJogo();
    const s = jogo.state;
    s.staff = [{ id: 1, role: 'enfermeiro', assignedSector: 'triagem', fatigue: 0, perks: ['triagem_manchester'] }];
    assert.equal(jogo.correr('bonusPerk("enfermeiro", "triagem", "triagem")'), 2);
    s.staff.push({ id: 2, role: 'enfermeiro', assignedSector: null, fatigue: 0, perks: ['triagem_manchester'] });
    assert.equal(jogo.correr('bonusPerk("enfermeiro", "triagem", "triagem")'), 2);
    s.staff = [{ id: 2, role: 'tecnico', assignedSector: 'mcdt', fatigue: 0, perks: ['diagnostico_preciso'] }];
    assert.equal(jogo.correr('fatorMCDT()'), 1.3);
    s.staff = [{ id: 3, role: 'auxiliar', assignedSector: 'verde', fatigue: 0, perks: ['resiliencia'] }];
    jogo.correr('processarFadiga()');
    assert.equal(s.staff[0].fatigue, 1);
});

test('compatibilidade adiciona perks vazios a jogos antigos', () => {
    const jogo = carregarJogo();
    const migrado = JSON.parse(
        jogo.correr(
            '(() => { const s = { staff: [{ id: 1, role: "medico" }], market: [{ id: 2, role: "tecnico" }] }; aplicarCompatibilidade(s); return JSON.stringify(s); })()',
        ),
    );
    assert.deepEqual(migrado.staff[0].perks, []);
    assert.deepEqual(migrado.market[0].perks, []);
});
