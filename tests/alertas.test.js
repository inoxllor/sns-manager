// Testes dos alertas com ação (js/alertas.js): condição, prioridade, ação, repetição e desaparecimento.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

// Turno em curso, sem doentes nem problemas
function emTurno() {
    const j = carregarJogo();
    j.correr(`prepararTurno(); state.flow.admissao = 0; state.flow.triagem = 0;
        SALAS.forEach((s) => { state.rooms[s].current = 0; });
        state.staff.forEach((p) => { p.fatigue = 10; });`);
    return j;
}
const alertas = (j) => JSON.parse(j.correr('JSON.stringify(alertasOperacionais())'));
const alerta = (j, id) => alertas(j).find((a) => a.id === id);

test('uma urgência calma não tem alertas', () => {
    assert.deepEqual(alertas(emTurno()), []);
});

test('Reanimação cheia é crítica, abre a sala e desaparece quando há lugar', () => {
    const j = emTurno();
    j.correr('state.rooms.reanima.current = state.rooms.reanima.max');
    const a = alerta(j, 'sector:reanima');
    assert.equal(a.gravidade, 'critico');
    assert.match(a.titulo, /Reanimação: sala cheia/);
    assert.deepEqual([a.acoes[0].tipo, a.acoes[0].alvo], ['sala', 'reanima']);
    j.correr('state.rooms.reanima.current = 0');
    assert.equal(alerta(j, 'sector:reanima'), undefined);
});

test('as outras salas passam de aviso a grave, com um só alerta por sala', () => {
    const j = emTurno();
    j.correr('state.rooms.verde.current = 18');
    assert.equal(alerta(j, 'sector:verde').gravidade, 'aviso');
    j.correr('state.rooms.verde.current = 20; state.turno.espera.verde = { minutos: 9000, saidas: 10 }');
    const lista = alertas(j).filter((a) => a.id === 'sector:verde');
    assert.equal(lista.length, 1);
    assert.equal(lista[0].gravidade, 'grave');
    assert.match(lista[0].detalhe, /tempo médio 900 min/);
});

test('a fila da triagem sobe de aviso a grave e a crítico e abre a triagem', () => {
    const j = emTurno();
    const limiar = j.correr('limiarFilaTriagem()');
    const nivel = (n) => {
        j.correr(`state.flow.admissao = ${n}`);
        return alerta(j, 'sector:triagem')?.gravidade;
    };
    assert.equal(nivel(1), undefined);
    assert.equal(nivel(Math.ceil(limiar * 0.75)), 'aviso');
    assert.equal(nivel(limiar), 'grave');
    assert.equal(nivel(limiar * 2), 'critico');
    assert.equal(alerta(j, 'sector:triagem').acoes[0].alvo, 'triagem');
});

test('sector sem equipa em turno: escolhe-se o reforço', () => {
    const j = emTurno();
    j.correr("pessoalDoSector('reanima').forEach((p) => { p.assignedSector = null; })");
    const a = alerta(j, 'sector:reanima');
    assert.deepEqual([a.tipo, a.gravidade], ['equipa', 'critico']);
    assert.deepEqual(
        a.acoes.map((x) => x.tipo),
        ['sala'],
    );
    assert.match(a.detalhe, /pode reforçar \(está sem sector\)/);
});

test('entre turnos há um só alerta de escala, com os sectores, as horas e o custo dos tarefeiros', () => {
    const j = carregarJogo();
    j.correr("garantirEscala(); state.staff.forEach((p) => { if (['laranja', 'amarelo'].includes(p.assignedSector)) p.semana.fill(''); })");
    const daEscala = () => alertas(j).filter((a) => a.tipo === 'equipa');
    assert.equal(daEscala().length, 1);
    let a = daEscala()[0];
    assert.equal(a.gravidade, 'aviso'); // os tarefeiros automáticos cobrem
    assert.match(a.detalhe, /Laranjas \(12 h\), Amarelos \(12 h\)/);
    assert.match(a.detalhe, /tarefeiros cobrem estas horas por cerca de €/);
    assert.deepEqual(
        a.acoes.map((x) => x.tipo),
        ['escala'],
    );
    j.correr('state.tarefeirosAuto = false');
    a = daEscala()[0];
    assert.equal(a.gravidade, 'grave');
    assert.match(a.detalhe, /ninguém cobre/);
    // Sem ninguém com o papel, a escala não chega: contrata-se
    j.correr("state.staff = state.staff.filter((p) => p.role !== 'tecnico')");
    assert.deepEqual(
        daEscala()[0].acoes.map((x) => x.rotulo),
        ['Abrir a escala', 'Contratar técnico'],
    );
    // Em turno volta a falar cada sala
    j.correr('prepararTurno()');
    assert.equal(alerta(j, 'escala'), undefined);
    assert.ok(alerta(j, 'sector:mcdt'));
});

test('poucas horas cobertas por tarefeiros não são alerta, mas são se ninguém as cobrir', () => {
    const j = carregarJogo();
    j.correr('garantirEscala()');
    assert.equal(j.correr('Object.values(buracosDoTurno()).flat().length'), 4); // hospital novo: 4 h nos Verdes
    assert.equal(alerta(j, 'escala'), undefined);
    j.correr('state.tarefeirosAuto = false');
    assert.equal(alerta(j, 'escala').gravidade, 'grave');
});

test('o custo anunciado é o que os tarefeiros automáticos custam no turno', () => {
    const j = carregarJogo();
    j.correr(
        "garantirEscala(); state.escalaAuto = false; state.staff.forEach((p) => { if (p.assignedSector === 'mcdt') p.semana.fill(''); })",
    );
    const previsto = j.correr('custoTarefeirosPrevisto()');
    assert.ok(previsto > 0);
    j.correr('prepararTurno()');
    const real = j.correr(
        "Math.round(state.staff.filter((p) => p.tarefeiro).reduce((t, p) => t + (p.salary / 12) * p.horas.length, 0) * modificador('salarios'))",
    );
    assert.equal(real, previsto);
});

test('a sugestão de reforço nunca deixa a Reanimação sem médico nem desfalca uma sala cheia', () => {
    const j = emTurno();
    j.correr("['laranja', 'amarelo'].forEach((s) => { state.rooms[s].current = state.rooms[s].max; })");
    assert.equal(j.correr("sugestaoReforco('laranja')"), null);
    j.correr('state.rooms.amarelo.current = 1');
    assert.equal(j.correr("sugestaoReforco('laranja').de"), 'amarelo');
});

test('exames atrasados abrem o circuito MCDT', () => {
    const j = emTurno();
    const pedido = (passos) =>
        j.correr(
            `state.mcdt.fila = [{ id: 1, sala: 'verde', exame: 'imagem', passosRestantes: 2, passosEspera: ${passos}, alertaAtraso: ${passos >= 4} }]`,
        );
    pedido(1);
    assert.equal(alerta(j, 'mcdt'), undefined);
    pedido(4);
    assert.equal(alerta(j, 'mcdt').gravidade, 'aviso');
    assert.equal(alerta(j, 'mcdt').acoes[0].alvo, 'mcdt');
    pedido(8);
    assert.equal(alerta(j, 'mcdt').gravidade, 'grave');
});

test('falta de camas abre a sala mais afetada', () => {
    const j = emTurno();
    j.correr('state.rooms.amarelo.current = 4; state.internamento.aguardam.amarelo = 3');
    const a = alerta(j, 'camas');
    assert.equal(a.gravidade, 'aviso');
    assert.equal(a.acoes[0].alvo, 'amarelo');
    j.correr('state.rooms.amarelo.current = 7; state.internamento.aguardam.amarelo = 7');
    assert.equal(alerta(j, 'camas').gravidade, 'grave');
    j.correr('state.internamento.aguardam.amarelo = 0');
    assert.equal(alerta(j, 'camas'), undefined);
});

test('fadiga, baixas e farmácia identificam as pessoas e a ação', () => {
    const j = emTurno();
    j.correr('state.staff[0].fatigue = 72; state.staff[1].fatigue = 90');
    const f = alerta(j, 'fadiga');
    assert.equal(f.gravidade, 'grave');
    assert.equal(f.acoes[0].alvo, j.state.staff[1].id); // o mais cansado primeiro
    j.correr("state.staff[2].escala = 'baixa'; state.staff[2].baixaTurnos = 2");
    const b = alerta(j, 'baixas');
    assert.match(b.detalhe, /volta dentro de 2 turno/);
    assert.deepEqual([b.acoes[0].tipo, b.acoes[0].alvo], ['ficha', j.state.staff[2].id]);
    j.correr('state.upgrades.pharmaStock = 30');
    assert.equal(alerta(j, 'farmacia').gravidade, 'aviso');
    j.correr('state.upgrades.pharmaStock = 0');
    assert.equal(alerta(j, 'farmacia').gravidade, 'grave');
    j.correr('state.upgrades.pharmaStock = 100');
    assert.equal(alerta(j, 'farmacia'), undefined);
});

test('a lista vem do mais urgente para o menos, sem ids repetidos', () => {
    const j = emTurno();
    j.correr('state.upgrades.pharmaStock = 30; state.rooms.verde.current = 20; state.rooms.reanima.current = 2');
    const l = alertas(j);
    assert.deepEqual(
        l.map((a) => a.gravidade),
        ['critico', 'grave', 'aviso'],
    );
    assert.equal(new Set(l.map((a) => a.id)).size, l.length);
});

test('cada alerta é notificado uma vez por turno, e outra só se piorar', () => {
    const j = emTurno();
    const novos = () => JSON.parse(j.correr('JSON.stringify(alertasPorNotificar(alertasOperacionais()).map((a) => a.gravidade))'));
    j.correr('state.rooms.verde.current = 18');
    assert.deepEqual(novos(), ['aviso']);
    assert.deepEqual(novos(), []);
    j.correr('state.rooms.verde.current = 20');
    assert.deepEqual(novos(), ['grave']);
    j.correr('state.rooms.verde.current = 0');
    novos();
    j.correr('state.rooms.verde.current = 20');
    assert.deepEqual(novos(), []); // voltou no mesmo turno: já foi dito
    j.correr('prepararTurno(); state.flow.admissao = 0; state.rooms.verde.current = 20');
    assert.ok(novos().includes('grave'));
});

test('calcular alertas não altera o estado nem gasta aleatoriedade, e aceita jogos antigos', () => {
    const j = emTurno();
    j.correr('state.rooms.reanima.current = 2; delete state.turno.alertasVistos; aplicarCompatibilidade(state)');
    const antes = j.correr('JSON.stringify(state)');
    alertas(j);
    assert.equal(j.correr('JSON.stringify(state)'), antes);
});
