// Verifica as garantias visuais dos temas sem depender de um browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'sns-manager.css'), 'utf8');

test('Sala de Comando mantém uma paleta escura para leitura nocturna', () => {
    assert.match(css, /body\.theme-comando[\s\S]*?--bg-color: #0b1220/);
    assert.match(css, /body\.theme-comando[\s\S]*?--text-main: #e6eaf2/);
});

test('Hospital tem superfícies claras e uma folha de impressão sem navegação', () => {
    assert.match(css, /body\.theme-hospital\s*\{[\s\S]*?--bg-color: #eaeff5/);
    assert.match(css, /@media print\s*\{[\s\S]*?body\.theme-hospital \.sidebar[\s\S]*?display: none !important/);
    assert.match(css, /body\.theme-hospital \.tab-content\.active[\s\S]*?box-shadow: none !important/);
});

test('Retro usa tipografia pixel, cantos retos e bordas reforçadas nos títulos', () => {
    assert.match(css, /body\.theme-retro\s*\{[\s\S]*?--radius-sm: 0/);
    assert.match(css, /body\.theme-retro\s*\{[\s\S]*?--border-w: 3px/);
    assert.match(css, /body\.theme-retro h1,[\s\S]*?font-family: var\(--font-titulos\)/);
});

test('Cyberpunk é o tema predefinido e mantém preto, cyan e verde néon', () => {
    const estado = fs.readFileSync(path.join(__dirname, '..', 'js/estado.js'), 'utf8');
    assert.match(estado, /theme: 'theme-cyberpunk'/);
    assert.match(css, /body\.theme-cyberpunk\s*\{[\s\S]*?--bg-color: #05050a/);
    assert.match(css, /--accent-cyan: #00f0ff/);
    assert.match(css, /--accent-emerald: #39ff14/);
});

test('os quatro temas adicionais definem superfícies, texto e estados de prioridade', () => {
    for (const tema of ['azul-profundo', 'grafite', 'areia', 'menta']) {
        const padrao = new RegExp('body\\.theme-' + tema + ' \\{[\\s\\S]*?\\n\\}');
        const bloco = css.match(padrao);
        assert.ok(bloco, 'falta o tema ' + tema);
        assert.match(bloco[0], /--bg-color:/);
        assert.match(bloco[0], /--panel-bg:/);
        assert.match(bloco[0], /--text-main:/);
        assert.match(bloco[0], /--heat-critical:/);
    }
});
