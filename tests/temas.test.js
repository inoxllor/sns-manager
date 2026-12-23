// Verifica as garantias visuais dos temas sem depender de um browser.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'sns-manager.css'), 'utf8');

test('Noite é o tema escuro por omissão e a Sala de Comando saiu', () => {
    assert.match(css, /body\.theme-noite[\s\S]*?--bg-color: #070b14/);
    assert.match(css, /body\.theme-noite[\s\S]*?--text-main: #eef3fb/);
    assert.doesNotMatch(css, /body\.theme-comando/);
    assert.match(css, /body\.theme-grafite[\s\S]*?--bg-color: #121212/);
    assert.match(css, /body\.theme-papel[\s\S]*?--bg-color: #f6f1e7/);
    assert.match(css, /body\.theme-mar[\s\S]*?--bg-color: #f3f7fb/);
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
