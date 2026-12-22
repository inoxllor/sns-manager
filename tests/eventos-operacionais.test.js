// Testes determinísticos dos novos acontecimentos operacionais.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

function aplicarEvento(j, id) {
    return j.correr(`EVENTOS.find((evento) => evento.id === '${id}').aplicar(state)`);
}

test('pico de afluência acrescenta chegadas à fila de admissão', () => {
    const j = carregarJogo();
    const antes = j.state.flow.admissao;
    const chegadas = j.state.turno.chegadas;
    aplicarEvento(j, 'pico-afluencia');
    assert.equal(j.state.flow.admissao, antes + 3);
    assert.equal(j.state.turno.chegadas, chegadas + 3);
});

test('interrupção técnica MCDT atrasa apenas exames em processamento', () => {
    const j = carregarJogo();
    j.state.mcdt.emCurso.push({ id: 99, passosRestantes: 2 });
    aplicarEvento(j, 'interrupcao-mcdt');
    assert.equal(j.state.mcdt.emCurso[0].passosRestantes, 3);
    assert.equal(j.state.mcdt.fila.length, 0);
});

test('reforço extraordinário de farmácia acrescenta stock sem ultrapassar 100', () => {
    const j = carregarJogo();
    j.state.upgrades.pharmaStock = 95;
    aplicarEvento(j, 'reforco-farmacia');
    assert.equal(j.state.upgrades.pharmaStock, 100);
    aplicarEvento(j, 'reforco-farmacia');
    assert.equal(j.state.upgrades.pharmaStock, 100);
});

test('novos acontecimentos têm probabilidades positivas e reduzidas', () => {
    const j = carregarJogo();
    for (const id of ['pico-afluencia', 'interrupcao-mcdt', 'reforco-farmacia']) {
        const probabilidade = j.correr(`EVENTOS.find((evento) => evento.id === '${id}').probabilidade`);
        assert.ok(probabilidade > 0 && probabilidade <= 0.004);
    }
});
