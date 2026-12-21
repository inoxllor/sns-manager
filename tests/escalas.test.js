// Testes das escalas semanais e reforços (js/escalas.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const medico = (j) => j.state.staff.find((s) => s.role === 'medico' && s.assignedSector === 'amarelo');
const porId = (j, id) => j.state.staff.find((s) => s.id === id);

test('o jogo começa com a escala semanal feita: 12 h para médicos e técnicos, 8 h para enfermeiros e auxiliares', () => {
    const j = carregarJogo();
    for (const p of j.state.staff) {
        assert.equal(p.semana.length, 7);
        const dur = j.correr(`HORARIO.duracao.${p.role}`);
        assert.equal(dur, ['medico', 'tecnico'].includes(p.role) ? 12 : 8);
        const codigos = Object.keys(j.correr(`HORARIO.turnos[${dur}]`));
        assert.ok(
            p.semana.every((c) => c === '' || codigos.includes(c)),
            `${p.name}: ${p.semana}`,
        );
        const horas = j.correr(`horasSemana(state.staff.find((s) => s.id === ${p.id}))`);
        assert.ok(horas > 0 && horas <= 40, `${p.name}: ${horas} h`);
    }
    // 3 enfermeiros na triagem: 5 turnos de 8 h cada, sem dois na mesma hora antes de cobrir tudo
    const enf = j.state.staff.filter((p) => p.role === 'enfermeiro');
    assert.ok(enf.every((p) => j.correr(`horasSemana(state.staff.find((s) => s.id === ${p.id}))`) === 40));
});

test('a escala respeita 11 h de descanso entre turnos e um turno por dia', () => {
    const j = carregarJogo();
    j.correr('gerarEscala("completo")');
    for (const p of j.state.staff) {
        const turnos = p.semana
            .map((c, d) => (c ? j.correr(`inicioTurnoTrabalho(${d}, '${c}', '${p.role}')`) : null))
            .filter((x) => x !== null)
            .sort((a, b) => a - b);
        const dur = j.correr(`HORARIO.duracao.${p.role}`);
        for (let i = 0; i < turnos.length; i++) {
            const seguinte = i + 1 < turnos.length ? turnos[i + 1] : turnos[0] + 168;
            assert.ok(seguinte - (turnos[i] + dur) >= 11, `${p.name}: descanso curto (${p.semana})`);
        }
    }
});

test('presença por hora: só está no sector nas horas do seu turno', () => {
    const j = carregarJogo();
    const p = medico(j);
    p.semana = ['D', '', '', '', '', '', ''];
    // Turno 0 = segunda de dia (08–20): presente; turno 1 = segunda à noite: ausente
    assert.equal(j.correr(`deServico(state.staff.find((s) => s.id === ${p.id}))`), true);
    assert.ok(j.pessoalDoSector('amarelo').some((s) => s.id === p.id));
    j.correr('state.turnCount = 1');
    assert.equal(j.correr(`deServico(state.staff.find((s) => s.id === ${p.id}))`), false);
    assert.equal(j.correr(`estadoEscala(state.staff.find((s) => s.id === ${p.id}))`), 'folga');
    // Enfermeiro de tarde (16–24): entra a meio do turno de dia
    const e = j.state.staff.find((s) => s.role === 'enfermeiro');
    e.semana = ['T', '', '', '', '', '', ''];
    j.correr('state.turnCount = 0; state.shiftRunning = true; state.shiftMinutes = 15');
    assert.equal(j.correr(`deServico(state.staff.find((s) => s.id === ${e.id}))`), false);
    j.correr('state.shiftMinutes = 9 * 60');
    assert.equal(j.correr(`deServico(state.staff.find((s) => s.id === ${e.id}))`), true);
    // A noite de 8 h (N, 00–08) pertence ao turno de noite do próprio dia
    e.semana = ['N', '', '', '', '', '', ''];
    j.correr('state.turnCount = 1; state.shiftMinutes = 5 * 60');
    assert.equal(j.correr(`deServico(state.staff.find((s) => s.id === ${e.id}))`), true);
});

test('folga tira o turno desse dia e só se muda entre turnos', () => {
    const j = carregarJogo();
    j.correr('state.tarefeirosAuto = false');
    const p = medico(j);
    p.semana = ['D', '', '', '', '', '', ''];
    assert.equal(j.correr(`definirEscala(${p.id}, 'folga')`), true);
    assert.equal(porId(j, p.id).semana[0], '');
    assert.equal(j.correr(`estadoEscala(state.staff.find((s) => s.id === ${p.id}))`), 'folga');
    assert.equal(j.ritmoAtendimento('amarelo'), 0);
    // De volta ao serviço: turno de dia (12 h) no mesmo sector
    assert.equal(j.correr(`definirEscala(${p.id}, 'servico')`), true);
    assert.equal(porId(j, p.id).semana[0], 'D');
    assert.equal(porId(j, p.id).assignedSector, 'amarelo');
    j.correr('state.shiftRunning = true');
    assert.equal(j.correr(`definirEscala(${p.id}, 'folga')`), false);
});

test('salário à hora: só se pagam as horas em que esteve de serviço', () => {
    const j = carregarJogo();
    j.correr('state.tarefeirosAuto = false');
    // Turno 0: segunda de dia. Médico 12 h, enfermeiro de manhã (8 h), auxiliar de folga
    const m = medico(j);
    const e = j.state.staff.find((s) => s.role === 'enfermeiro');
    j.correr("state.staff.forEach((s) => { s.semana = ['', '', '', '', '', '', '']; })");
    m.semana[0] = 'D';
    e.semana[0] = 'M';
    const r = j.simularTurnoCompleto();
    // 12 h × salário/12 + 8 h × salário/12 (a prorrogação não conta horas)
    assert.equal(r.totalSalarios, Math.round(m.salary + (e.salary / 12) * 8));
    assert.equal(r.horasExtra, 0);
    assert.equal(r.deServico, 2);
    // Quem esteve de folga recupera tudo; quem trabalhou fica com fadiga
    assert.ok(j.state.staff.filter((s) => s.id !== m.id && s.id !== e.id).every((s) => s.fatigue === 0));
    assert.ok(porId(j, m.id).fatigue > 0);
});

test('acima de 40 h na semana as horas pagam-se como horas extra (150%)', () => {
    const j = carregarJogo();
    j.correr('state.tarefeirosAuto = false');
    const p = medico(j);
    j.correr("state.staff.forEach((s) => { s.semana = ['', '', '', '', '', '', '']; })");
    p.semana[0] = 'D';
    p.horasRecentes = [12, 12, 12]; // 36 h nos últimos turnos: 4 das 12 h de hoje passam das 40
    assert.equal(j.correr(`emHorasExtra(state.staff.find((s) => s.id === ${p.id}))`), true);
    const r = j.simularTurnoCompleto();
    const porHora = p.salary / 12;
    assert.equal(r.horasExtra, Math.round(8 * porHora * 0.5));
    assert.equal(r.totalSalarios, Math.round(12 * porHora + 8 * porHora * 0.5));
    // A janela desliza: guarda os 13 turnos anteriores ao próximo
    for (let i = 0; i < 15; i++) j.correr('fecharEscalaDoTurno()');
    assert.equal(porId(j, p.id).horasRecentes.length, 13);
});

test('tarefeiro manual faz o turno inteiro, é pago ao preço de tarefeiro e sai', () => {
    const j = carregarJogo();
    j.correr('state.tarefeirosAuto = false');
    const n = j.state.staff.length;
    const t = j.correr("contratarTarefeiro('medico')");
    assert.equal(t.tarefeiro, true);
    assert.equal(t.salary, j.correr('TAREFEIRO.custo.medico'));
    assert.equal(t.perks.length, 0);
    assert.equal(t.horas.length, 12);
    assert.ok(porId(j, t.id).assignedSector);
    const r = j.simularTurnoCompleto();
    assert.equal(r.custoTarefeiros, t.salary);
    assert.equal(j.state.staff.length, n);
    j.correr('state.shiftRunning = true');
    assert.equal(j.correr("contratarTarefeiro('medico')"), null);
});

test('tarefeiros automáticos cobrem só as horas sem ninguém no sector', () => {
    const j = carregarJogo();
    const p = medico(j);
    j.correr("state.staff.forEach((s) => { s.semana = ['', '', '', '', '', '', '']; })");
    p.semana[0] = 'D'; // Amarelos cobertos no turno de dia de segunda
    j.correr('prepararTurno()');
    const tar = j.state.staff.filter((s) => s.tarefeiro);
    assert.equal(tar.length, 5); // um por sector sem ninguém
    assert.ok(!tar.some((s) => s.assignedSector === 'amarelo'));
    assert.ok(tar.every((s) => s.horas.length === 12));
    for (const id of j.correr('Object.keys(SECTORS)')) assert.equal(j.pessoalDoSector(id).length, 1, id);
    assert.ok(j.logs.some((l) => /tarefeiro\(s\) cobrem/.test(l.msg)));
    // Desligados: o sector fica vazio
    const k = carregarJogo();
    k.correr("state.tarefeirosAuto = false; state.staff.forEach((s) => { s.semana = ['', '', '', '', '', '', '']; }); prepararTurno()");
    assert.equal(k.state.staff.filter((s) => s.tarefeiro).length, 0);
    assert.equal(k.pessoalDoSector('reanima').length, 0);
});

test('o custo previsto inclui os tarefeiros automáticos', () => {
    const j = carregarJogo();
    const comTar = j.correr('custoPrevistoTurno()');
    j.correr('state.tarefeirosAuto = false');
    const semTar = j.correr('custoPrevistoTurno()');
    const buracos = j.correr('Object.values(buracosDoTurno()).reduce((t, h) => t + h.length, 0)');
    assert.ok(buracos === 0 ? comTar === semTar : comTar > semTar);
});

test('contratado entra na escala quando é alocado, nas horas por cobrir', () => {
    const j = carregarJogo();
    const id = j.correr("state.market.find((c) => c.role === 'medico').id");
    j.state.budget = 1e7;
    assert.equal(j.correr(`contratarDoMercado(${id}).ok`), true);
    assert.equal(porId(j, id).semana, null);
    const buracosAntes = j.correr('buracosDoTurno().amarelo ? buracosDoTurno().amarelo.length : 0');
    const r = j.correr(`alocarNoSector(${id}, 'amarelo')`);
    assert.equal(r.ok, true);
    const p = porId(j, id);
    const horas = j.correr(`horasSemana(state.staff.find((s) => s.id === ${id}))`);
    assert.ok(horas > 0 && horas <= 40);
    // Não fica ao mesmo tempo que o colega se houver horas sem ninguém
    const colega = medico(j);
    const juntos = p.semana.filter((c, d) => c && colega.semana[d] === c).length;
    assert.equal(juntos, 0);
    assert.ok(j.correr('buracosDoTurno().amarelo ? buracosDoTurno().amarelo.length : 0') <= buracosAntes);
    // Papel errado é recusado
    assert.equal(j.correr(`alocarNoSector(${id}, 'triagem').ok`), false);
});

test('fadiga muito alta no fim do turno pode dar baixa, que acaba ao fim de uns turnos', () => {
    const j = carregarJogo();
    j.correr('ESCALA.baixaRiscoPorPonto = 1; state.staff.forEach((s) => { s.horasTrabalhadas = 12; s.fatigue = 90; })');
    j.correr('fecharEscalaDoTurno()');
    const baixas = j.state.staff.filter((s) => s.escala === 'baixa');
    assert.equal(baixas.length, j.state.staff.length);
    assert.ok(baixas.every((s) => s.assignedSector === null && s.baixaTurnos >= 2 && s.baixaTurnos <= 4));
    assert.ok(j.state.staff.every((s) => !j.correr(`deServico(state.staff.find((x) => x.id === ${s.id}))`)));
    // Durante a baixa não trabalha nem é pago; regressa ao sector no fim
    j.correr(
        'ESCALA.baixaRiscoPorPonto = 0; state.tarefeirosAuto = false; state.staff.forEach((s) => { s.baixaTurnos = 1; s.fatigue = 0; })',
    );
    j.correr('iniciarEscalaDoTurno()');
    const r = j.correr('fecharEscalaDoTurno()');
    assert.equal(r.salarios, 0);
    assert.ok(j.state.staff.every((s) => s.escala === 'servico' && s.assignedSector));
});

test('escala automática refaz a semana no início de cada semana', () => {
    const j = carregarJogo();
    j.correr("state.escalaAuto = true; state.staff.forEach((s) => { s.semana = ['', '', '', '', '', '', '']; })");
    j.correr('state.turnCount = 3; iniciarEscalaDoTurno()');
    assert.ok(j.state.staff.filter((s) => !s.tarefeiro).every((s) => s.semana.every((c) => c === '')));
    j.correr('fecharEscalaDoTurno(); state.turnCount = 14; iniciarEscalaDoTurno()');
    assert.ok(j.state.staff.filter((s) => !s.tarefeiro).every((s) => s.semana.some((c) => c)));
});

test('sector prioritário sem equipa recebe alguém de um sector com mais de uma pessoa', () => {
    const j = carregarJogo();
    j.correr("state.staff.filter((s) => s.role === 'medico').forEach((s) => { s.assignedSector = 'amarelo'; })");
    j.correr('alocarLivres()');
    assert.equal(j.correr("equipaDoSector('reanima').length"), 1);
});

test('o fecho do turno inclui custos de funcionamento por doente', () => {
    const j = carregarJogo();
    const r = j.simularTurnoCompleto();
    const c = j.correr('ECONOMIA');
    assert.equal(r.custoFuncionamento, c.custoEstrutura + (j.state.turno.altas + j.state.turno.internados) * c.custoPorDoente);
});

test('jogos gravados antigos: folga passa a vir da escala e ganham horas recentes', () => {
    const j = carregarJogo();
    const s = j.correr(
        "aplicarCompatibilidade({ turnCount: 3, staff: [{ id: 1, role: 'medico', escala: 'folga', servicoRecente: [1, 1] }, { id: 2, role: 'medico', tarefeiro: true }] })",
    );
    assert.equal(s.escalaAuto, false);
    assert.equal(s.tarefeirosAuto, true);
    assert.equal(s.staff[0].escala, 'servico');
    assert.deepEqual(Array.from(s.staff[0].horasRecentes), []);
    assert.equal(s.staff[0].servicoRecente, undefined);
    // Tarefeiro de um jogo antigo: faz o turno inteiro (turno 3 = terça à noite, 20h → 44)
    assert.equal(s.staff[1].horas[0], 44);
    assert.equal(s.staff[1].horas.length, 12);
    // Ao carregar, quem não tem escala ganha uma
    j.correr('state.staff.forEach((p) => { delete p.semana; }); garantirEscala()');
    assert.ok(j.state.staff.every((p) => Array.isArray(p.semana) && p.semana.some((c) => c)));
});

test('grelha semanal: mudar o turno de um dia respeita 48 h e 11 h de descanso', () => {
    const j = carregarJogo();
    const p = medico(j);
    j.correr(`state.staff.find((s) => s.id === ${p.id}).semana = ['D', '', '', '', '', '', '']`);
    // Noite de domingo (20h) seguida do dia de segunda (08h): 0 h de descanso
    assert.equal(j.correr(`definirTurnoSemana(${p.id}, 6, 'N').motivo`), 'descanso');
    assert.equal(j.correr(`definirTurnoSemana(${p.id}, 1, 'N').ok`), true);
    assert.equal(j.correr(`definirTurnoSemana(${p.id}, 3, 'D').ok`), true);
    assert.equal(j.correr(`definirTurnoSemana(${p.id}, 5, 'D').ok`), true); // 48 h
    assert.equal(j.correr(`definirTurnoSemana(${p.id}, 4, 'N').motivo`), 'horas');
    assert.equal(j.correr(`definirTurnoSemana(${p.id}, 0, 'M').motivo`), 'invalido'); // M é de 8 h
    assert.equal(j.correr(`definirTurnoSemana(${p.id}, 0, '').ok`), true);
    // Rodar: folga → D → N → folga, saltando o que não se pode
    assert.equal(j.correr(`rodarTurnoSemana(${p.id}, 0)`), 'D');
    j.correr('state.shiftRunning = true');
    assert.equal(j.correr(`definirTurnoSemana(${p.id}, 0, '').motivo`), 'turno');
});

test('cobertura da semana conta quem está em cada turno e as horas por cobrir', () => {
    const j = carregarJogo();
    const cob = j.correr("coberturaSemana('triagem')");
    assert.deepEqual([...cob.codigos], ['M', 'T', 'N']);
    // 3 enfermeiros × 5 turnos = 15 dos 21 turnos da triagem com uma pessoa
    const cheios = cob.dias.reduce((t, d) => t + Object.values(d).filter((n) => n > 0).length, 0);
    assert.equal(cheios, 15);
    const porCobrir = j.correr('horasPorCobrirSemana()');
    j.correr("gerarEscala('minimo')");
    assert.equal(j.correr('horasPorCobrirSemana()'), porCobrir);
    assert.ok(porCobrir > 0);
});
