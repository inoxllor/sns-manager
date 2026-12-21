// Testes dos olheiros, da negociação e dos contratos a termo (js/mercado.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const C = (id) => `state.market.find((m) => m.id === ${id})`;

test('sem observação os atributos vêem-se num intervalo que contém o valor real; observar revela-os', () => {
    const j = carregarJogo();
    j.correr('renovarMercado(); renovarMercado()');
    for (const c of j.state.market) {
        for (const nome of ['tecnica', 'rapidez', 'equipa', 'resistencia']) {
            const [min, max] = j.correr(`intervaloAtributo(${C(c.id)}, '${nome}')`);
            assert.ok(min <= c.atributos[nome] && c.atributos[nome] <= max, `${c.name} ${nome}`);
            assert.ok(max - min >= 3);
        }
    }
    j.correr("state.progressao.desbloqueados.push('olheiros')");
    const id = j.state.market[0].id;
    const orc = j.state.budget;
    assert.equal(j.correr(`observarCandidato(${id}).ok`), true);
    assert.equal(j.state.budget, orc - 400);
    const [min, max] = j.correr(`intervaloAtributo(${C(id)}, 'tecnica')`);
    assert.equal(min, max);
    assert.equal(j.correr(`observarCandidato(${id}).motivo`), 'ja_observado');
});

test('contrato curto pede mais, sem termo pede menos; abaixo do pedido a hipótese cai até zero', () => {
    const j = carregarJogo();
    const id = j.state.market[0].id;
    const s = j.state.market[0].salary;
    assert.ok(j.correr(`salarioPedidoContrato(${C(id)}, 'curto')`) > s);
    assert.ok(j.correr(`salarioPedidoContrato(${C(id)}, 'efetivo')`) < s);
    const pedido = j.correr(`salarioPedidoContrato(${C(id)}, 'medio')`);
    assert.equal(j.correr(`probabilidadeAceitar(${C(id)}, { contrato: 'medio', salario: ${pedido} })`), 1);
    const meio = j.correr(`probabilidadeAceitar(${C(id)}, { contrato: 'medio', salario: ${Math.round(pedido * 0.95)} })`);
    assert.ok(meio > 0 && meio < 1);
    assert.equal(j.correr(`probabilidadeAceitar(${C(id)}, { contrato: 'medio', salario: ${Math.round(pedido * 0.5)} })`), 0);
});

test('proposta aceite contrata com o salário e a duração acordados', () => {
    const j = carregarJogo();
    const id = j.state.market[0].id;
    const r = j.correr(`negociarContratacao(${id}, { contrato: 'curto', salario: 999 })`);
    assert.equal(r.aceite, true);
    const p = j.state.staff.find((s) => s.id === id);
    assert.equal(p.salary, 999);
    assert.equal(p.contratoAte, 4 * 14);
    assert.equal(j.correr(`turnosAteFimContrato(state.staff.find((s) => s.id === ${id}))`), 56);
    assert.equal(r.custo, 999 * 3 + p.exp * 10);
});

test('propostas impossíveis são recusadas e à terceira o candidato desiste', () => {
    const j = carregarJogo();
    const id = j.state.market[0].id;
    for (let k = 0; k < 2; k++) {
        const r = j.correr(`negociarContratacao(${id}, { contrato: 'medio', salario: 1 })`);
        assert.equal(r.aceite, false);
        assert.equal(r.desistiu, undefined);
    }
    const r = j.correr(`negociarContratacao(${id}, { contrato: 'medio', salario: 1 })`);
    assert.equal(r.desistiu, true);
    assert.equal(
        j.state.market.some((m) => m.id === id),
        false,
    );
});

test('outras ULS disputam os melhores candidatos', () => {
    const j = carregarJogo();
    assert.equal(j.correr('rivaisInteressados({ id: 5, atributos: { tecnica: 6, rapidez: 6, equipa: 6, resistencia: 6 } }).length'), 0);
    const bom = j.correr('rivaisInteressados({ id: 5, atributos: { tecnica: 18, rapidez: 18, equipa: 18, resistencia: 18 } })');
    assert.equal(bom.length, 2);
    assert.ok(bom.every((n) => j.state.league.some((h) => h.name === n && !h.isPlayer)));
});

test('no fim do contrato a termo renova com moral boa e sai com moral baixa', () => {
    const j = carregarJogo();
    j.correr(
        'state.turnCount = 30; state.staff[0].contratoAte = 30; state.staff[0].moral = 80; state.staff[1].contratoAte = 30; state.staff[1].moral = 20',
    );
    const r = j.correr('processarContratos()');
    assert.equal(r.renovados.length, 1);
    assert.equal(r.saidas.length, 1);
    assert.equal(j.state.staff[0].contratoAte, 30 + 12 * 14);
    assert.ok(j.state.staff[0].salary >= j.correr('valorMercado(state.staff[0])'));
    assert.equal(j.state.staff.length, 7);
});

test('contratar sem negociação mantém o salário pedido e fica sem termo', () => {
    const j = carregarJogo();
    const c = j.state.market[0];
    j.correr(`contratarDoMercado(${c.id})`);
    const p = j.state.staff.find((s) => s.id === c.id);
    assert.equal(p.salary, c.salary);
    assert.equal(p.contratoAte, null);
});
