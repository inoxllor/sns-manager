// Testes da moral e das conversas individuais (js/moral.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const P = (id) => `state.staff.find((s) => s.id === ${id})`;

test('a moral mexe no rendimento: 70 é neutro, acima rende mais, abaixo rende menos', () => {
    const j = carregarJogo();
    assert.equal(j.correr('fatorMoral({ moral: 70 })'), 1);
    assert.ok(Math.abs(j.correr('fatorMoral({ moral: 100 })') - 1.06) < 1e-9);
    assert.ok(Math.abs(j.correr('fatorMoral({ moral: 20 })') - 0.9) < 1e-9);
    assert.equal(j.correr('fatorMoral({})'), 1); // tarefeiros e jogos antigos
});

test('cansaço, horas extra, mortes e salário baixo descem o alvo da moral', () => {
    const j = carregarJogo();
    const ctx = '{ mortes: 0, reputacao: 90 }';
    j.correr(`${P(1)}.fatigue = 0; ${P(1)}.salary = valorMercado(${P(1)})`);
    const base = j.correr(`alvoMoral(${P(1)}, ${ctx}).alvo`);
    j.correr(`${P(1)}.fatigue = 85`);
    assert.ok(j.correr(`alvoMoral(${P(1)}, ${ctx}).alvo`) < base - 20);
    j.correr(`${P(1)}.fatigue = 0`);
    assert.ok(j.correr(`alvoMoral(${P(1)}, { mortes: 3, reputacao: 90 }).alvo`) === base - 12);
    j.correr(`${P(1)}.salary = Math.round(valorMercado(${P(1)}) * 0.8)`);
    const r = j.correr(`alvoMoral(${P(1)}, ${ctx})`);
    assert.ok(r.alvo < base - 10);
    assert.ok(r.motivos.includes('salário abaixo do mercado'));
});

test('moral baixa gera um pedido; sem resposta no prazo conta como recusa', () => {
    const j = carregarJogo();
    j.correr(`state.progressao.desbloqueados.push('moral'); state.turnCount = 10; ${P(2)}.moral = 30; ${P(2)}.salary = 200`);
    const r = j.correr('processarMoral({ mortes: 0, reputacao: 90 })');
    assert.deepEqual([...r.pedidos], [j.correr(`${P(2)}.name`)]);
    assert.equal(j.correr(`${P(2)}.pedido.tipo`), 'aumento');
    assert.ok(j.correr(`${P(2)}.pedido.salario`) > 200);
    assert.equal(j.correr('pedidosPendentes().length'), 1);
    const antes = j.correr(`${P(2)}.moral`);
    j.correr('state.turnCount = 14');
    j.correr('processarMoral({ mortes: 0, reputacao: 90 })');
    assert.equal(j.correr(`${P(2)}.pedido`), null);
    assert.ok(j.correr(`${P(2)}.moral`) < antes);
});

test('aceitar um aumento paga mais e sobe a moral; recusar desce', () => {
    const j = carregarJogo();
    j.correr(`${P(3)}.moral = 40; ${P(3)}.pedido = { tipo: 'aumento', salario: 400, chegada: 0, prazo: 4 }`);
    assert.equal(j.correr(`responderPedido(3, 'aceitar').ok`), true);
    assert.equal(j.correr(`${P(3)}.salary`), 400);
    assert.equal(j.correr(`${P(3)}.moral`), 65);
    j.correr(`${P(3)}.pedido = { tipo: 'aumento', salario: 450, chegada: 0, prazo: 4 }`);
    j.correr(`responderPedido(3, 'recusar')`);
    assert.equal(j.correr(`${P(3)}.salary`), 400);
    assert.equal(j.correr(`${P(3)}.moral`), 53);
    assert.equal(j.correr(`responderPedido(3, 'recusar').motivo`), 'sem_pedido');
});

test('pedido de menos horas tira um turno da semana; de sector muda a pessoa', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('moral'); garantirEscala()");
    const antes = j.correr(`horasSemana(${P(4)})`);
    j.correr(`${P(4)}.pedido = { tipo: 'horario', chegada: 0, prazo: 4 }; responderPedido(4, 'aceitar')`);
    assert.ok(j.correr(`horasSemana(${P(4)})`) < antes);
    // Dr. Rodrigo Neves (Clínica Geral) está nos Amarelos; sem afinidade num sector de médicos noutro sítio
    j.correr(`${P(1)}.spec = 'Cirurgia Geral'`); // Ana Silva na Reanimação, rende mais no Laranja
    assert.equal(j.correr(`sectorDesejado(${P(1)})`), 'laranja');
    j.correr(`${P(1)}.pedido = { tipo: 'sector', sector: 'laranja', chegada: 0, prazo: 4 }`);
    assert.equal(j.correr(`responderPedido(1, 'aceitar').ok`), true);
    assert.equal(j.correr(`${P(1)}.assignedSector`), 'laranja');
});

test('conversar dá um resultado sorteado; elogiar só uma vez por semana', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('moral')");
    j.correr(`${P(5)}.moral = 50; ${P(5)}.pedido = { tipo: 'aumento', salario: 300, chegada: 0, prazo: 4 }`);
    const r = j.correr(`responderPedido(5, 'conversar')`);
    assert.equal(j.correr(`${P(5)}.moral`), r.correuBem ? 60 : 44);
    assert.equal(j.correr('elogiarProfissional(5).ok'), true);
    assert.equal(j.correr('elogiarProfissional(5).motivo'), 'recente');
    j.correr('state.turnCount += 7');
    assert.equal(j.correr('elogiarProfissional(5).ok'), true);
});

test('quem passa 3 fechos seguidos abaixo de 20 demite-se e deixa de ser chefe', () => {
    const j = carregarJogo();
    j.correr(`state.chiefDoctorId = 1; ${P(1)}.moral = 0; ${P(1)}.salary = 50; ${P(1)}.fatigue = 100; MORAL.pedidoLimiar = -1`);
    let saidas = [];
    for (let t = 0; t < 3; t++) saidas = saidas.concat(j.correr('processarMoral({ mortes: 5, reputacao: 30 }).saidas'));
    assert.equal(saidas.length, 1);
    assert.equal(j.correr('state.staff.some((s) => s.id === 1)'), false);
    assert.equal(j.state.chiefDoctorId, null);
});

test('sem gestão, ao longo de 3 semanas, a equipa faz pedidos mas ninguém se demite', () => {
    const j = carregarJogo({ semente: 2 });
    let pedidos = 0;
    let saidas = 0;
    for (let t = 0; t < 42; t++) {
        const r = j.simularTurnoCompleto();
        pedidos += r.moral.pedidos.length;
        saidas += r.moral.saidas.length;
    }
    assert.ok(pedidos > 0);
    assert.equal(saidas, 0);
});

test('jogo gravado sem moral recebe os valores por omissão', () => {
    const j = carregarJogo();
    const s = j.correr("aplicarCompatibilidade({ staff: [{ id: 9, role: 'auxiliar', exp: 70 }] })");
    assert.equal(s.staff[0].moral, 70);
    assert.equal(s.staff[0].pedido, null);
    assert.equal(s.staff[0].turnosDesmotivado, 0);
});
