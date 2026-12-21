// Testes dos presets de escala e do risco de baixa previsto (js/escalas.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('guardar e aplicar um preset repõe folgas, sectores e estratégias', () => {
    const j = carregarJogo();
    const enf = j.correr("state.staff.filter((p) => p.role === 'enfermeiro').map((p) => p.id)");
    j.correr(`definirEscala(${enf[0]}, 'folga'); state.strategyNurses = 'rotativo'`);
    const preset = j.guardarPresetEscala('Noite curta');
    assert.equal(preset.nome, 'Noite curta');
    assert.ok(!preset.servico.includes(enf[0]));

    j.correr(`definirEscala(${enf[0]}, 'servico'); state.strategyNurses = 'intensivo'`);
    const r = j.aplicarPresetEscala(preset.id);
    assert.ok(r);
    assert.equal(j.correr(`state.staff.find((p) => p.id === ${enf[0]}).escala`), 'folga');
    assert.equal(j.correr('state.strategyNurses'), 'rotativo');
    for (const [id, sec] of Object.entries(preset.sectores)) {
        assert.equal(j.correr(`state.staff.find((p) => p.id === ${id}).assignedSector`), sec);
    }
});

test('o mesmo nome substitui o preset e há um limite de presets guardados', () => {
    const j = carregarJogo();
    const a = j.guardarPresetEscala('A');
    assert.equal(j.guardarPresetEscala('A').id, a.id);
    const max = j.correr('PRESETS_MAX');
    for (let i = 1; i < max; i++) assert.ok(j.guardarPresetEscala(`P${i}`));
    assert.equal(j.guardarPresetEscala('Um a mais'), null);
    assert.equal(j.guardarPresetEscala('   '), null);
    assert.equal(j.apagarPresetEscala(a.id), true);
    assert.equal(j.correr('state.presetsEscala.length'), max - 1);
});

test('a noite económica dá folgas sem deixar sectores sem o seu papel', () => {
    const j = carregarJogo();
    const r = j.aplicarPresetEscala('economica');
    assert.ok(r.folga > 0);
    assert.equal(j.correr('state.strategyDoctors'), 'rotativo');
    for (const id of j.correr('Object.keys(SECTORS)')) assert.ok(j.pessoalDoSector(id).length >= 1, `sector ${id} vazio`);
    j.aplicarPresetEscala('reforco');
    assert.equal(j.correr("state.staff.filter((p) => p.escala === 'folga').length"), 0);
});

test('presets não mudam a escala durante o turno', () => {
    const j = carregarJogo();
    j.correr('prepararTurno()');
    assert.equal(j.aplicarPresetEscala('inverno'), null);
    assert.equal(j.guardarPresetEscala('X'), null);
});

test('risco de baixa previsto segue a fadiga projetada para o fim do turno', () => {
    const j = carregarJogo();
    const id = j.correr("state.staff.find((p) => p.assignedSector === 'amarelo').id");
    j.correr(`state.staff.forEach((p) => { p.fatigue = 0; }); state.staff.find((p) => p.id === ${id}).fatigue = 60`);
    // Entre turnos: 60 + 48 passos × 1 (padrão) → 100 → risco (100 − 75) × 1,5% = 37,5%
    const lista = j.riscoBaixaPrevisto();
    assert.equal(lista.length, 1);
    assert.equal(lista[0].id, id);
    assert.equal(lista[0].fadiga, 100);
    assert.equal(lista[0].risco, 0.38);
    // Sem sector descansa: deixa de haver risco
    j.correr(`state.staff.find((p) => p.id === ${id}).assignedSector = null`);
    assert.equal(j.riscoBaixaPrevisto().length, 0);
});

test('o aviso de risco de baixa sai uma vez, uma hora antes do fim', () => {
    const j = carregarJogo();
    j.correr("prepararTurno(); state.staff.find((p) => p.assignedSector === 'verde').fatigue = 95");
    j.correr('state.shiftMinutes = state.shiftDuration - 120');
    assert.equal(j.avisarRiscoBaixa(), null);
    j.correr('state.shiftMinutes = state.shiftDuration - 60');
    const lista = j.avisarRiscoBaixa();
    assert.ok(lista.length >= 1);
    assert.ok(j.logs.some((l) => /Risco de baixa no fecho/.test(l.msg)));
    assert.equal(j.avisarRiscoBaixa(), null);
});

test('jogos gravados sem presets recebem uma lista vazia', () => {
    const j = carregarJogo();
    const s = j.correr('aplicarCompatibilidade({})');
    assert.deepEqual([...s.presetsEscala], []);
});
