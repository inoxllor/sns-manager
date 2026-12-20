// Testes da fase 1: decisões com efeito (fadiga, experiência, afluência, farmácia, tempos, mercado).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('quem não está alocado descansa e toda a equipa recupera entre turnos', () => {
    const j = carregarJogo();
    j.correr('state.staff.forEach(s => { s.fatigue = 80; }); state.staff[0].assignedSector = null; processarFadiga()');
    assert.equal(j.state.staff[0].fatigue, 78.5);
    assert.equal(j.state.staff[1].fatigue, 81);
    j.correr('descansoEntreTurnos()');
    assert.equal(j.state.staff[1].fatigue, 24.3); // 81 × 30% (fase 3: quem trabalhou recupera 70%)
});

test('fadiga alta baixa o ritmo da sala', () => {
    const j = carregarJogo();
    const descansado = j.ritmoAtendimento('laranja');
    j.correr("state.staff.forEach(s => { if (s.assignedSector === 'laranja') s.fatigue = 100; })");
    const exausto = j.ritmoAtendimento('laranja');
    assert.ok(exausto < descansado * 0.8, `${exausto} vs ${descansado}`);
    j.correr("state.staff.forEach(s => { if (s.assignedSector === 'laranja') s.fatigue = 50; })");
    assert.equal(j.ritmoAtendimento('laranja'), descansado); // até ao limiar não perde nada
});

test('escala rotativa rende menos e a intensiva rende mais', () => {
    const j = carregarJogo();
    const padrao = j.ritmoAtendimento('laranja');
    j.correr("state.strategyDoctors = 'rotativo'");
    assert.ok(j.ritmoAtendimento('laranja') < padrao);
    j.correr("state.strategyDoctors = 'intensivo'");
    assert.ok(j.ritmoAtendimento('laranja') > padrao);
});

test('médico sénior e especialista trata mais depressa e erra menos', () => {
    const j = carregarJogo();
    j.correr(
        "state.staff.find(s => s.assignedSector === 'reanima').exp = 60; state.staff.find(s => s.assignedSector === 'reanima').spec = 'Pediatria'",
    );
    const ritmoJunior = j.ritmoAtendimento('reanima');
    const erroJunior = j.probabilidadeErro('reanima');
    j.correr(
        "state.staff.find(s => s.assignedSector === 'reanima').exp = 95; state.staff.find(s => s.assignedSector === 'reanima').spec = 'Cuidados Intensivos'",
    );
    assert.ok(j.ritmoAtendimento('reanima') > ritmoJunior);
    assert.ok(j.probabilidadeErro('reanima') < erroJunior * 0.7);
});

test('erros clínicos custam reputação e entram nos custos do turno', () => {
    const j = carregarJogo({ semente: 5 });
    j.correr("state.staff.forEach(s => { s.fatigue = 100; s.exp = 50; s.spec = 'Nenhuma'; })");
    const r = j.simularTurnoCompleto();
    assert.ok(r.eventosAdversos > 0);
    assert.equal(r.custoEventos, r.eventosAdversos * j.ERROS.custo);
    assert.ok(j.logs.some((l) => l.msg.includes('Evento adverso')));
});

test('turno de dia recebe mais doentes do que o de noite', () => {
    const contar = (turnCount) => {
        const j = carregarJogo({ semente: 11 });
        j.correr(`state.turnCount = ${turnCount}; prepararTurno()`);
        let total = 0;
        for (let i = 0; i < 48; i++) {
            const antes = j.state.flow.admissao + j.state.flow.triagem;
            j.correr('state.shiftMinutes += 15; processarEntradaDoentes()');
            total += j.state.flow.admissao + j.state.flow.triagem - antes + j.state.turno.espera.triagem.saidas;
            j.state.turno.espera.triagem.saidas = 0;
        }
        return total;
    };
    const dia = contar(0);
    const noite = contar(1);
    assert.ok(dia > noite * 1.5, `dia ${dia}, noite ${noite}`);
});

test('a hora do relógio segue o turno: dia às 08h, noite às 20h', () => {
    const j = carregarJogo();
    j.correr('state.shiftMinutes = 15');
    assert.equal(j.horaDoDia(), 8);
    j.correr('state.shiftMinutes = 600; state.turnCount = 1');
    assert.equal(j.horaDoDia(), 5); // 20h + 9h45
});

test('a farmácia gasta stock ao tratar doentes e avisa quando esgota', () => {
    const j = carregarJogo({ semente: 2 });
    j.simularTurnoCompleto();
    assert.ok(j.state.upgrades.pharmaStock < 100);
    j.correr('state.upgrades.pharmaStock = 0.1');
    j.simularTurnoCompleto();
    assert.equal(j.state.upgrades.pharmaStock, 0);
    assert.ok(j.logs.some((l) => l.msg.includes('Farmácia esgotada')));
});

test('sem stock na farmácia as salas erram mais', () => {
    const j = carregarJogo();
    const comStock = j.probabilidadeErro('laranja');
    j.correr('state.upgrades.pharmaStock = 0');
    assert.ok(Math.abs(j.probabilidadeErro('laranja') - comStock * j.FARMACIA.erroSemStock) < 1e-9);
});

test('tempos médios por cor são calculados no turno', () => {
    const j = carregarJogo({ semente: 3 });
    const r = j.simularTurnoCompleto();
    for (const fila of ['triagem', 'reanima', 'laranja', 'amarelo', 'verde']) {
        assert.ok(r.tempos[fila] === null || r.tempos[fila] >= 0, fila);
    }
    assert.ok(r.tempos.verde > 0 && r.tempos.amarelo > 0);
    j.correr('prepararTurno()');
    assert.equal(j.tempoMedio('verde'), null); // turno novo começa sem dados
});

test('o mercado renova-se a cada turno com ids únicos', () => {
    const j = carregarJogo({ semente: 6 });
    const idsIniciais = j.state.market.map((c) => c.id).join();
    for (let i = 0; i < 5; i++) j.simularTurnoCompleto();
    const mercado = j.state.market;
    assert.notEqual(mercado.map((c) => c.id).join(), idsIniciais);
    assert.ok(mercado.length > 0 && mercado.length <= j.MERCADO.tamanhoMaximo);
    const ids = [...j.state.staff, ...mercado].map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const c of mercado) {
        assert.ok(['medico', 'enfermeiro', 'tecnico', 'auxiliar'].includes(c.role));
        assert.ok(c.exp >= 50 && c.exp <= 96 && c.salary > 0);
    }
});

test('a gravação automática grava sem toast e o jogo volta a carregar', () => {
    const j = carregarJogo();
    j.simularTurnoCompleto();
    assert.equal(j.correr('salvarJogo(true)'), true);
    assert.equal(j.toasts.length, 0);
    const gravado = JSON.parse(j.localStorage.getItem('sns_manager_save'));
    assert.equal(gravado.turnCount, 1);
    assert.equal(gravado.timerId, null);
});
