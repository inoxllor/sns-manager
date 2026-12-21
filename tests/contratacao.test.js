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
    // De serviço a semana toda (turno 0 = segunda de manhã)
    const ref2 = { ...ref, semana: Array(7).fill('M') };
    const ref12 = { ...ref, semana: Array(7).fill('D') };
    s.staff = [{ ...ref2, id: 1, role: 'enfermeiro', assignedSector: 'triagem', perks: ['triagem_manchester'] }];
    assert.equal(jogo.correr('capacidadeTriagem()'), 6);
    s.staff.push({ ...ref, id: 2, role: 'enfermeiro', assignedSector: null, perks: ['triagem_manchester'] });
    assert.equal(jogo.correr('capacidadeTriagem()'), 6); // quem não está na triagem não conta
    s.staff = [{ ...ref12, id: 3, role: 'tecnico', assignedSector: 'mcdt', perks: ['diagnostico_preciso'] }];
    assert.ok(Math.abs(jogo.correr('fatorMCDT()') - 1.3) < 1e-9);
    s.staff = [{ ...ref2, id: 4, role: 'auxiliar', assignedSector: 'verde', perks: ['resiliencia'] }];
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

test('custo de recrutamento inclui integração e valida os dados do candidato', () => {
    const jogo = carregarJogo();
    assert.equal(jogo.correr('calcularCustoRecrutamento({ salary: 200, exp: 80 })'), 1400);
    assert.equal(jogo.correr('calcularCustoRecrutamento({ salary: -1, exp: 80 })'), null);
    assert.equal(jogo.correr('calcularCustoRecrutamento({ salary: 200, exp: Number.NaN })'), null);
});

test('contratar remove o candidato, desconta o custo e prepara-o para a escala', () => {
    const jogo = carregarJogo();
    const candidato = jogo.state.market[0];
    const custo = jogo.correr('calcularCustoRecrutamento(state.market[0])');
    const saldo = jogo.state.budget;
    const resultado = jogo.correr('contratarDoMercado(101)');
    assert.equal(resultado.ok, true);
    assert.equal(jogo.state.budget, saldo - custo);
    assert.equal(
        jogo.state.market.some((p) => p.id === 101),
        false,
    );
    const contratado = jogo.state.staff.find((p) => p.id === 101);
    assert.ok(contratado);
    assert.equal(contratado.assignedSector, null);
    assert.equal(contratado.fatigue, 0);
    assert.equal(contratado.escala, 'servico');
    assert.deepEqual(Array.from(contratado.perks), Array.from(candidato.perks));
    assert.deepEqual(Array.from(contratado.horasRecentes), []);
    assert.equal(contratado.semana, null); // entra na escala quando for alocado
});

test('contratação sem orçamento ou com candidato inexistente não altera o estado', () => {
    const jogo = carregarJogo();
    const saldo = jogo.state.budget;
    jogo.correr('state.budget = 0');
    const semSaldo = jogo.correr('contratarDoMercado(101)');
    assert.equal(semSaldo.ok, false);
    assert.equal(semSaldo.motivo, 'orcamento_insuficiente');
    assert.equal(
        jogo.state.market.some((p) => p.id === 101),
        true,
    );
    assert.equal(
        jogo.state.staff.some((p) => p.id === 101),
        false,
    );
    const inexistente = jogo.correr('contratarDoMercado(99999)');
    assert.equal(inexistente.ok, false);
    assert.equal(inexistente.motivo, 'candidato_indisponivel');
    assert.equal(jogo.state.budget, 0);
    assert.ok(saldo >= 0);
});

test('contratação descarta perks desconhecidos ou incompatíveis com a profissão', () => {
    const jogo = carregarJogo();
    jogo.correr("state.market[0].perks = ['decisao_rapida', 'triagem_manchester', 'perk_inexistente']");
    const resultado = jogo.correr('contratarDoMercado(101)');
    assert.equal(resultado.ok, true);
    assert.deepEqual(Array.from(resultado.profissional.perks), ['decisao_rapida']);
    jogo.correr(
        "state.market[0] = { id: 777, name: 'Auxiliar de teste', role: 'auxiliar', exp: 70, salary: 90, perks: ['logistica_agil'] }",
    );
    const auxiliar = jogo.correr('contratarDoMercado(777)');
    assert.deepEqual(Array.from(auxiliar.profissional.perks), ['logistica_agil']); // mantém perk condicionado ao sector
});
