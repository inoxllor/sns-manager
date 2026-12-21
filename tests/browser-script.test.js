// Garante que a suite Playwright mantém sintaxe válida e cobre os percursos essenciais.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '..', 'tools', 'testar-browser.js'), 'utf8');

test('o teste de browser tem sintaxe JavaScript válida', () => {
    assert.doesNotThrow(() => new vm.Script(script, { filename: 'tools/testar-browser.js' }));
});

test('o teste de browser cobre turno, navegação, mapa, persistência, impressão e mobile', () => {
    for (const percurso of [
        'state.shiftRunning',
        "switchTab('gabinete')",
        'tab-tactical',
        'relatorio-overlay',
        'salvarJogo()',
        'carregarJogoSalvo',
        "emulateMedia({ media: 'print' })",
        'setViewportSize({ width: 390, height: 844 })',
    ]) {
        assert.ok(script.includes(percurso), `Falta cobertura do percurso: ${percurso}`);
    }
});
