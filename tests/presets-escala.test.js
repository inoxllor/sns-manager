// Testes dos presets de escala e do risco de baixa previsto (js/escalas.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('guardar e aplicar um preset repõe a escala semanal, sectores e estratégias', () => {
    const j = carregarJogo();
    const enf = j.correr("state.staff.filter((p) => p.role === 'enfermeiro').map((p) => p.id)");
    j.correr(`definirEscala(${enf[0]}, 'folga'); state.strategyNurses = 'rotativo'`);
    const semana = [...j.correr(`state.staff.find((p) => p.id === ${enf[0]}).semana`)];
    const preset = j.guardarPresetEscala('Noite curta');
    assert.equal(preset.nome, 'Noite curta');
    assert.deepEqual([...preset.semanas[enf[0]]], semana);

    j.correr(`definirEscala(${enf[0]}, 'servico'); state.strategyNurses = 'intensivo'`);
    const r = j.aplicarPresetEscala(preset.id);
    assert.ok(r);
    assert.equal(j.correr(`estadoEscala(state.staff.find((p) => p.id === ${enf[0]}))`), 'folga');
    assert.deepEqual([...j.correr(`state.staff.find((p) => p.id === ${enf[0]}).semana`)], semana);
    assert.equal(j.correr('state.strategyNurses'), 'rotativo');
    for (const [id, sec] of Object.entries(preset.sectores)) {
        assert.equal(j.correr(`state.staff.find((p) => p.id === ${id}).assignedSector`), sec);
    }
});

test('preset guardado antes das escalas semanais ainda se aplica (só sectores)', () => {
    const j = carregarJogo();
    j.correr(
        "state.presetsEscala.push({ id: 'velho', nome: 'Velho', medicos: 'padrao', enfermeiros: 'padrao', servico: [], sectores: {} })",
    );
    const r = j.aplicarPresetEscala('velho');
    assert.ok(r.deServico > 0);
    assert.ok(j.state.staff.every((p) => p.semana.some((c) => c)));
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

test('a noite económica faz a escala mínima e a manhã reforçada a completa', () => {
    const j = carregarJogo();
    // Com mais enfermeiros do que turnos por cobrir, a mínima deixa gente sem turnos
    j.state.budget = 1e7;
    const ids = j.correr("state.market.filter((c) => c.role === 'enfermeiro').map((c) => c.id)");
    for (const id of ids) {
        j.correr(`contratarDoMercado(${id})`);
        j.correr(`alocarNoSector(${id}, 'triagem')`);
    }
    j.aplicarPresetEscala('economica');
    assert.equal(j.correr('state.strategyDoctors'), 'rotativo');
    const horasMin = j.correr("state.staff.filter((p) => p.role === 'enfermeiro').reduce((t, p) => t + horasSemana(p), 0)");
    assert.ok(horasMin <= 168, `${horasMin} h`);
    j.aplicarPresetEscala('reforco');
    const horasMax = j.correr("state.staff.filter((p) => p.role === 'enfermeiro').reduce((t, p) => t + horasSemana(p), 0)");
    assert.ok(horasMax >= horasMin);
    // Nunca mais pessoas ao mesmo tempo do que a lotação da triagem
    for (let h = 0; h < 168; h++) assert.ok(j.correr(`presentesNaHora('triagem', ${h})`) <= j.correr('SECTORS.triagem.slots'));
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
