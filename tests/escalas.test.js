// Testes das escalas e reforços (js/escalas.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const medico = (j) => j.state.staff.find((s) => s.role === 'medico' && s.assignedSector === 'amarelo');

test('folga tira o profissional do sector e só se muda entre turnos', () => {
    const j = carregarJogo();
    const id = medico(j).id;
    assert.equal(j.correr(`definirEscala(${id}, 'folga')`), true);
    assert.equal(medico(j), undefined);
    const p = j.state.staff.find((s) => s.id === id);
    assert.equal(p.escala, 'folga');
    assert.equal(j.ritmoAtendimento('amarelo'), 0);
    // De volta ao serviço: regressa ao sector onde estava
    assert.equal(j.correr(`definirEscala(${id}, 'servico')`), true);
    assert.equal(p.assignedSector, 'amarelo');
    j.correr('state.shiftRunning = true');
    assert.equal(j.correr(`definirEscala(${id}, 'folga')`), false);
});

test('só quem trabalhou é pago e quem esteve de folga recupera toda a fadiga', () => {
    const j = carregarJogo();
    const salarioTotal = j.state.staff.reduce((t, p) => t + p.salary, 0);
    const p = medico(j);
    j.correr(`definirEscala(${p.id}, 'folga')`);
    const r = j.simularTurnoCompleto();
    assert.equal(r.totalSalarios, salarioTotal - p.salary);
    assert.equal(r.deServico, j.state.staff.length - 1);
    assert.equal(j.state.staff.find((s) => s.id === p.id).fatigue, 0);
    assert.ok(j.state.staff.some((s) => s.id !== p.id && s.fatigue > 0));
});

test('acima do limite de turnos recentes o turno paga-se como horas extra', () => {
    const j = carregarJogo();
    const p = medico(j);
    j.correr(`state.staff.find((s) => s.id === ${p.id}).servicoRecente = Array(14).fill(1)`);
    assert.equal(j.correr(`emHorasExtra(state.staff.find((s) => s.id === ${p.id}))`), true);
    const base = j.state.staff.reduce((t, s) => t + s.salary, 0);
    const r = j.simularTurnoCompleto();
    assert.equal(r.horasExtra, Math.round(p.salary * 0.5));
    assert.equal(r.totalSalarios, base + Math.round(p.salary * 0.5));
    // A janela desliza: fica com 14 entradas
    assert.equal(j.state.staff.find((s) => s.id === p.id).servicoRecente.length, 14);
});

test('tarefeiro trabalha um turno, é pago ao preço de tarefeiro e sai', () => {
    const j = carregarJogo();
    const n = j.state.staff.length;
    const t = j.correr("contratarTarefeiro('medico')");
    assert.equal(t.tarefeiro, true);
    assert.equal(t.salary, j.correr('TAREFEIRO.custo.medico'));
    assert.equal(t.perks.length, 0);
    j.correr('alocarLivres()');
    assert.ok(j.state.staff.find((s) => s.id === t.id).assignedSector);
    const r = j.simularTurnoCompleto();
    assert.equal(r.custoTarefeiros, t.salary);
    assert.equal(j.state.staff.length, n);
    j.correr('state.shiftRunning = true');
    assert.equal(j.correr("contratarTarefeiro('medico')"), null);
});

test('fadiga muito alta no fim do turno pode dar baixa, que acaba ao fim de uns turnos', () => {
    const j = carregarJogo();
    j.correr('ESCALA.baixaRiscoPorPonto = 1; state.staff.forEach((s) => { s.trabalhou = true; s.fatigue = 90; })');
    j.correr('fecharEscalaDoTurno()');
    const baixas = j.state.staff.filter((s) => s.escala === 'baixa');
    assert.equal(baixas.length, j.state.staff.length);
    assert.ok(baixas.every((s) => s.assignedSector === null && s.baixaTurnos >= 2 && s.baixaTurnos <= 4));
    // Durante a baixa não trabalha nem é pago; regressa ao sector no fim
    j.correr('ESCALA.baixaRiscoPorPonto = 0; state.staff.forEach((s) => { s.baixaTurnos = 1; s.fatigue = 0; })');
    j.correr('iniciarEscalaDoTurno()');
    const r = j.correr('fecharEscalaDoTurno()');
    assert.equal(r.salarios, 0);
    assert.ok(j.state.staff.every((s) => s.escala === 'servico' && s.assignedSector));
});

test('escala automática dá folga aos cansados sem deixar sectores vazios', () => {
    const j = carregarJogo();
    j.correr('state.escalaAuto = true; state.staff.forEach((s) => { s.fatigue = 60; })');
    j.correr('iniciarEscalaDoTurno()');
    const folgas = j.state.staff.filter((s) => s.escala === 'folga');
    // Há 3 enfermeiros para 1 sector: 2 vão de folga; médicos (3 para 3 sectores) ficam todos
    assert.equal(folgas.filter((s) => s.role === 'enfermeiro').length, 2);
    assert.equal(folgas.filter((s) => s.role === 'medico').length, 0);
    for (const id of j.correr('Object.keys(SECTORS)')) assert.ok(j.correr(`pessoalDoSector('${id}').length`) > 0, `${id} vazio`);
    // No turno seguinte voltam (descansaram tudo)
    j.correr('state.staff.forEach((s) => { s.fatigue = 0; }); iniciarEscalaDoTurno()');
    assert.equal(j.state.staff.filter((s) => s.escala === 'folga').length, 0);
});

test('sector prioritário vazio recebe alguém de um sector menos prioritário', () => {
    const j = carregarJogo();
    j.correr(
        "state.staff.find((s) => s.assignedSector === 'reanima').escala = 'baixa'; state.staff.find((s) => s.assignedSector === 'reanima').assignedSector = null",
    );
    j.correr('alocarLivres()');
    assert.equal(j.correr("pessoalDoSector('reanima').length"), 1);
    assert.equal(j.correr("pessoalDoSector('amarelo').length"), 0);
});

test('o fecho do turno inclui custos de funcionamento por doente', () => {
    const j = carregarJogo();
    const r = j.simularTurnoCompleto();
    const c = j.correr('ECONOMIA');
    assert.equal(r.custoFuncionamento, c.custoEstrutura + (j.state.turno.altas + j.state.turno.internados) * c.custoPorDoente);
});

test('jogos gravados antigos ficam com toda a equipa de serviço', () => {
    const j = carregarJogo();
    const s = j.correr("aplicarCompatibilidade({ staff: [{ id: 1, role: 'medico' }] })");
    assert.equal(s.escalaAuto, false);
    assert.equal(s.staff[0].escala, 'servico');
    assert.deepEqual(JSON.parse(JSON.stringify(s.staff[0].servicoRecente)), []);
});
