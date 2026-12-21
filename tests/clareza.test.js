// Testes da clareza do jogo: gargalo dominante (js/regras.js), comparação entre turnos
// (js/indicadores.js) e snapshot do jogo (js/persistencia.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('gargaloDominante aponta a sala cheia', () => {
    const j = carregarJogo();
    j.correr('state.rooms.laranja.current = state.rooms.laranja.max');
    const g = j.correr('gargaloDominante()');
    assert.equal(g.sectorId, 'laranja');
    assert.equal(g.carga, 1);
    assert.equal(g.gravidade, 'grave');
    assert.equal(g.minutosAteCheio, 0);
    assert.match(g.motivo, /ocupação 100%/);
});

test('sector sem a equipa exigida passa à frente de uma sala quase cheia', () => {
    const j = carregarJogo();
    j.correr('state.rooms.amarelo.current = 10');
    j.correr("state.staff.filter((s) => s.assignedSector === 'reanima').forEach((s) => { s.assignedSector = null; })");
    const g = j.correr('gargaloDominante()');
    assert.equal(g.sectorId, 'reanima');
    assert.match(g.motivo, /sem medico/);
    assert.ok(g.carga > 1);
});

test('sem pressão, o gargalo é o sector mais carregado e não tem gravidade', () => {
    const j = carregarJogo();
    j.correr('state.staff.forEach((s) => { s.fatigue = 0; }); state.rooms.verde.current = 5');
    const g = j.correr('gargaloDominante()');
    assert.equal(g.sectorId, 'verde');
    assert.equal(g.carga, 0.25);
    assert.equal(g.gravidade, null);
});

test('minutosAteEncher usa o ritmo líquido do turno', () => {
    const j = carregarJogo();
    j.correr('prepararTurno(); state.shiftMinutes = 60'); // 4 passos
    j.correr('state.rooms.laranja.current = 4; state.turno.entradas.laranja = 6; state.turno.espera.laranja.saidas = 2');
    // +1 doente por passo, faltam 2 lugares (máx. 6): 2 passos = 30 min
    assert.equal(j.correr("minutosAteEncher('laranja')"), 30);
    j.correr('state.turno.espera.laranja.saidas = 6'); // a esvaziar
    assert.equal(j.correr("minutosAteEncher('laranja')"), null);
    assert.equal(j.correr("minutosAteEncher('triagem')"), null);
});

test('o turno conta os doentes colocados em cada sala', () => {
    const j = carregarJogo();
    const r = j.simularTurnoCompleto();
    const entradas = j.correr('state.turno.entradas');
    const total = Object.values(entradas).reduce((t, n) => t + n, 0);
    assert.ok(total > 0);
    assert.ok(total <= r.indicadores.chegadas);
});

test('compararComTurnoAnterior dá as variações entre os dois últimos turnos', () => {
    const j = carregarJogo();
    assert.equal(j.correr('compararComTurnoAnterior()'), null);
    j.simularTurnoCompleto();
    const um = j.correr('compararComTurnoAnterior()');
    assert.equal(um.anterior, null);
    assert.equal(um.delta, null);
    j.simularTurnoCompleto();
    const c = j.correr('compararComTurnoAnterior()');
    assert.equal(c.delta.saldo, c.atual.saldo - c.anterior.saldo);
    assert.equal(c.delta.altas, c.atual.altas - c.anterior.altas);
    assert.equal(c.delta.posicao, c.atual.posicao - c.anterior.posicao);
    for (const k of Object.keys(c.atual.tempos)) {
        const a = c.atual.tempos[k];
        const b = c.anterior.tempos[k];
        assert.equal(c.delta.tempos[k], a === null || b === null ? null : a - b);
    }
});

test('snapshot do jogo exporta o estado e volta a ler-se', () => {
    const j = carregarJogo();
    const r = j.simularTurnoCompleto();
    j.correr('state.timerId = 42');
    const snap = j.snapshotJogo(r);
    assert.equal(snap.formato, 'sns-manager-snapshot');
    assert.equal(snap.turno, 1);
    assert.equal(snap.state.timerId, null);
    assert.equal(snap.relatorio.saldoTurno, r.saldoTurno);
    const lido = j.lerSnapshot(JSON.stringify(snap));
    assert.equal(lido.budget, j.correr('state.budget'));
    assert.equal(lido.staff.length, j.correr('state.staff.length'));
    assert.throws(() => j.lerSnapshot('{"formato":"outro"}'), /não é um snapshot/);
});

test('jogos gravados sem contagem de entradas recebem-na', () => {
    const j = carregarJogo();
    const s = j.correr('aplicarCompatibilidade({ turno: { altas: 0, espera: turnoVazio().espera, eventosAdversos: 0 } })');
    assert.deepEqual({ ...s.turno.entradas }, { reanima: 0, laranja: 0, amarelo: 0, verde: 0 });
});
