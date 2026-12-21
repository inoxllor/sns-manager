// Testes da cadeia de internamento: doentes à espera de cama ocupam macas (js/simulacao.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

// Põe doentes à espera de cama numa sala (ocupam macas)
const aguardar = (j, sala, n) => j.correr(`state.rooms.${sala}.current += ${n}; state.internamento.aguardam.${sala} += ${n}`);

test('as vagas libertam primeiro os Laranjas e tiram os doentes da sala', () => {
    const j = carregarJogo();
    j.correr('prepararTurno(); INTERNAMENTO.vagasPorHora.fill(8)'); // 2 vagas por passo, sem sorteio
    aguardar(j, 'laranja', 1);
    aguardar(j, 'amarelo', 2);
    assert.equal(j.processarInternamento(), 2);
    assert.equal(j.correr('state.internamento.aguardam.laranja'), 0);
    assert.equal(j.correr('state.internamento.aguardam.amarelo'), 1);
    assert.equal(j.correr('state.rooms.laranja.current'), 0);
    assert.equal(j.correr('state.rooms.amarelo.current'), 1);
    assert.equal(j.correr('state.turno.espera.cama.saidas'), 2);
});

test('sem vagas ninguém sai e quem espera cama não é tratado', () => {
    const j = carregarJogo();
    j.correr("prepararTurno(); state.modificadores = [{ tipo: 'internamento', valor: 0, turnos: 1 }]");
    aguardar(j, 'laranja', 3);
    assert.equal(j.processarInternamento(), 0);
    j.processarAtendimento();
    assert.equal(j.correr('state.rooms.laranja.current'), 3);
    assert.equal(j.correr('state.turno.espera.laranja.saidas'), 0);
});

test('Laranjas à espera de cama não seguram a prorrogação', () => {
    const j = carregarJogo();
    aguardar(j, 'laranja', 2);
    assert.equal(j.criticosPorEstabilizar(), false);
    j.correr('state.rooms.laranja.current++');
    assert.equal(j.criticosPorEstabilizar(), true);
});

test('a obra UICD acrescenta vagas a qualquer hora', () => {
    const j = carregarJogo();
    j.correr('prepararTurno()');
    const antes = j.vagasInternamentoPorPasso();
    j.correr('state.upgrades.uicd = true');
    assert.ok(Math.abs(j.vagasInternamentoPorPasso() - antes - j.correr('OBRAS.uicd.vagas') / 4) < 1e-9);
    assert.equal(j.fatorMCDT(), j.correr('(() => { state.upgrades.uicd = false; return fatorMCDT(); })()'));
});

test('tirar camas da sala nunca deixa mais doentes à espera do que na sala', () => {
    const j = carregarJogo();
    aguardar(j, 'verde', 20);
    j.correr('state.rooms.verde.max = 25; ROOM_BASE.verde = 10');
    j.recalcularCapacidades();
    assert.equal(j.correr('state.rooms.verde.current'), 10);
    assert.equal(j.correr('state.internamento.aguardam.verde'), 10);
});

test('num turno completo há esperas por cama e o tempo de sala as inclui', () => {
    const j = carregarJogo({ semente: 1 });
    let comCama = 0;
    for (let t = 0; t < 6; t++) {
        const r = j.simularTurnoCompleto();
        if (r.tempos.cama !== null) comCama++;
        const ag = j.correr('state.internamento.aguardam');
        for (const s of ['laranja', 'amarelo', 'verde']) assert.ok(ag[s] >= 0 && ag[s] <= j.correr(`state.rooms.${s}.current`));
    }
    assert.ok(comCama > 0);
});

test('jogos gravados sem internamento recebem os valores por omissão', () => {
    const j = carregarJogo();
    const s = j.correr(
        'aplicarCompatibilidade({ upgrades: { labFast: true }, turno: { espera: { triagem: { minutos: 0, saidas: 0 } } } })',
    );
    assert.deepEqual({ ...s.internamento.aguardam }, { laranja: 0, amarelo: 0, verde: 0 });
    assert.equal(s.upgrades.uicd, false);
    assert.deepEqual({ ...s.turno.espera.cama }, { minutos: 0, saidas: 0 });
});
