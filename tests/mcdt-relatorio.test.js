// Cobertura estática do resumo MCDT no relatório de fecho de turno.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ui = fs.readFileSync(path.join(__dirname, '..', 'js', 'ui.js'), 'utf8');

test('o relatório captura e apresenta o impacto operacional MCDT', () => {
    assert.doesNotThrow(() => new vm.Script(ui, { filename: 'js/ui.js' }));
    assert.match(ui, /r\.mcdtResumo = \{/);
    assert.match(ui, /atrasados: pedidosMCDT\.filter/);
    assert.match(ui, /maiorEspera: pedidosMCDT\.reduce/);
    assert.match(ui, /function htmlMcdtResumo\(mcdt\)/);
    assert.match(ui, /Circuito MCDT no fecho do turno/);
    assert.match(ui, /não significam, por si só, dano clínico/);
});
