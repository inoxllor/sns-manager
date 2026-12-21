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
