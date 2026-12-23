// Regressão visual da planta: classes e estados sem tocar no motor clínico.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'sns-manager.css'), 'utf8');
const mapa = fs.readFileSync(path.join(__dirname, '..', 'js', 'mapa.js'), 'utf8');
const persistencia = fs.readFileSync(path.join(__dirname, '..', 'js', 'persistencia.js'), 'utf8');

test('planta diferencia salas, temas e estados operacionais', () => {
    for (const sala of ['entrada', 'triagem', 'reanima', 'laranja', 'amarelo', 'verde', 'mcdt', 'altas', 'pessoal']) {
        assert.match(css, new RegExp(`#edroom-${sala}\\s*\\{`));
    }
    assert.match(css, /\.ed-room\.ed-aviso/);
    assert.match(css, /\.ed-room\.ed-overload/);
    assert.match(css, /body\.theme-hospital \.ed-room/);
    assert.match(css, /body\.theme-retro \.ed-room/);
});

test('pictogramas dos doentes combinam forma e prioridade, não apenas cor', () => {
    for (const prioridade of ['reanima', 'laranja', 'amarelo', 'verde', 'triagem', 'entrada']) {
        assert.match(css, new RegExp(`\\.ed-prioridade-${prioridade}\\s*\\{`));
        assert.match(mapa, new RegExp(`ed-prioridade-${prioridade}`));
    }
    assert.match(mapa, /setAttribute\('aria-hidden', 'true'\)/);
});

test('a planta respeita movimento reduzido', () => {
    assert.match(css, /prefers-reduced-motion:\s*reduce/);
    assert.match(mapa, /prefers-reduced-motion:\s*reduce/);
});

test('estados das salas são anunciados com ocupação, equipa e alertas', () => {
    assert.match(mapa, /room\.setAttribute\('aria-pressed', String\(selecionada\)\)/);
    assert.match(
        mapa,
        /room\.setAttribute\([\s\S]*?'aria-label'[\s\S]*?ocupacao[\s\S]*?op\.equipa\.length[\s\S]*?op\.fadigaMedia[\s\S]*?alertas/,
    );
    assert.match(mapa, /state\.mcdt\.fila\.length/);
    assert.match(mapa, /state\.mcdt\.emCurso\.length/);
});

test('sinalética das salas usa símbolos funcionais e mantém nomes legíveis', () => {
    const labels = ['entrada', 'triagem', 'reanima', 'laranja', 'amarelo', 'verde', 'mcdt', 'altas', 'pessoal'];
    assert.ok(mapa.includes('ed-room-label-${id}'), 'o JavaScript deve gerar a classe a partir do identificador da sala');
    for (const sala of labels) {
        assert.ok(css.includes(`.ed-room-label-${sala}::before`), `falta o pictograma CSS da sala ${sala}`);
    }
    assert.ok(css.includes('body.theme-hospital .ed-room .ed-room-label::before'));
    assert.ok(css.includes('body.theme-retro .ed-room .ed-room-label::before'));
});


test('carregar um jogo sincroniza a planta com o estado restaurado', () => {
    assert.match(persistencia, /if \(typeof inicializarMapa === 'function'\) inicializarMapa\(\)/);
    assert.match(mapa, /function inicializarMapa\(\)/);
    for (const sala of ['entrada', 'triagem', 'reanima', 'laranja', 'amarelo', 'verde', 'mcdt', 'altas', 'pessoal']) {
        assert.match(mapa, new RegExp('edroom-' + sala + '|MAP_ZONES'));
    }
});
