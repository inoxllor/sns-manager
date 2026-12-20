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
    // Profissionais de referência (exp 80, sem afinidade, descansados) rendem 1.0
    const ref = { exp: 80, spec: 'Sem especialidade', fatigue: 0 };
    s.chiefNurseId = null;
    s.staff = [{ ...ref, id: 1, role: 'enfermeiro', assignedSector: 'triagem', perks: ['triagem_manchester'] }];
    assert.equal(jogo.correr('capacidadeTriagem()'), 6);
    s.staff.push({ ...ref, id: 2, role: 'enfermeiro', assignedSector: null, perks: ['triagem_manchester'] });
    assert.equal(jogo.correr('capacidadeTriagem()'), 6); // quem não está na triagem não conta
    s.staff = [{ ...ref, id: 3, role: 'tecnico', assignedSector: 'mcdt', perks: ['diagnostico_preciso'] }];
    assert.ok(Math.abs(jogo.correr('fatorMCDT()') - 1.3) < 1e-9);
    s.staff = [{ ...ref, id: 4, role: 'auxiliar', assignedSector: 'verde', perks: ['resiliencia'] }];
    jogo.correr('processarFadiga()');
    assert.equal(s.staff[0].fatigue, 0.8);
});

test('candidatos gerados no mercado trazem até 2 perks do seu papel', () => {
    const jogo = carregarJogo();
    for (let i = 0; i < 50; i++) {
        const c = jogo.correr('gerarCandidato()');
        assert.ok(c.perks.length <= 2);
        assert.equal(new Set(c.perks).size, c.perks.length);
        for (const id of c.perks) assert.ok(jogo.correr(`PERKS[${JSON.stringify(id)}]`).papeis.includes(c.role));
    }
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
