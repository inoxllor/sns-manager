// Testes de estrutura: ficheiros carregados pelo HTML e coerência dos dados em data/.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { carregarJogo, FICHEIROS_MOTOR, RAIZ } = require('../tools/carregar-jogo.js');

const html = fs.readFileSync(path.join(RAIZ, 'sns-manager.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);

test('o HTML carrega todos os ficheiros de js/ e data/', () => {
    const existentes = ['data', 'js'].flatMap((d) =>
        fs
            .readdirSync(path.join(RAIZ, d))
            .filter((f) => f.endsWith('.js'))
            .map((f) => `${d}/${f}`),
    );
    for (const f of existentes) assert.ok(scripts.includes(f), `falta <script src="${f}"> no HTML`);
    for (const f of scripts) assert.ok(fs.existsSync(path.join(RAIZ, f)), `${f} não existe`);
});

test('o motor é carregado no HTML pela mesma ordem que nos testes', () => {
    const ordemHtml = scripts.filter((s) => FICHEIROS_MOTOR.includes(s));
    assert.deepEqual(ordemHtml, FICHEIROS_MOTOR);
    const ultimoMotor = Math.max(...FICHEIROS_MOTOR.map((f) => scripts.indexOf(f)));
    const primeiroUi = Math.min(...scripts.filter((s) => !FICHEIROS_MOTOR.includes(s)).map((s) => scripts.indexOf(s)));
    assert.ok(ultimoMotor < primeiroUi, 'os ficheiros de interface devem vir depois do motor');
});

test('os ids de pessoal e mercado são únicos', () => {
    const j = carregarJogo();
    const ids = [...j.state.staff, ...j.state.market].map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length);
});

test('pessoal e candidatos têm papéis válidos', () => {
    const j = carregarJogo();
    const papeis = new Set(j.correr('Object.values(SECTORS).map(s => s.papelReq)'));
    for (const p of [...j.state.staff, ...j.state.market]) {
        assert.ok(papeis.has(p.role), `${p.name}: papel ${p.role}`);
        assert.ok(p.avatarIdx >= 0 && p.avatarIdx < j.correr('NUM_AVATARES'), `${p.name}: avatarIdx`);
    }
});

test('equipamentos só apontam para sectores que existem', () => {
    const j = carregarJogo();
    const sectores = j.correr('Object.keys(SECTORS)');
    for (const [tipo, eq] of Object.entries(j.correr('EQUIP_CATALOG'))) {
        for (const s of eq.sectores) assert.ok(sectores.includes(s), `${tipo}: sector ${s}`);
        assert.ok(eq.custo > 0, `${tipo}: custo`);
    }
});

test('eventos têm probabilidade, texto e função aplicar', () => {
    const j = carregarJogo();
    for (const ev of j.correr('EVENTOS')) {
        assert.ok(ev.probabilidade > 0 && ev.probabilidade < 1, ev.id);
        assert.equal(typeof ev.texto, 'string');
        assert.equal(typeof ev.aplicar, 'function');
    }
});

test('a liga tem exatamente um hospital do jogador', () => {
    const j = carregarJogo();
    assert.equal(j.state.league.filter((h) => h.isPlayer).length, 1);
});
