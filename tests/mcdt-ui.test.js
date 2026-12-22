// Cobertura estática da orientação operacional MCDT no mapa táctico.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const mapa = fs.readFileSync(path.join(__dirname, '..', 'js', 'mapa.js'), 'utf8');

test('o mapa apresenta resultados MCDT diferenciados por sala', () => {
    assert.doesNotThrow(() => new vm.Script(mapa, { filename: 'js/mapa.js' }));
    assert.match(mapa, /Resultados MCDT disponíveis/);
    assert.match(mapa, /Análises: \$\{resultadosSala\.laboratorio\}/);
    assert.match(mapa, /Imagiologia: \$\{resultadosSala\.imagem\}/);
    assert.match(mapa, /state\.mcdt\.resultados\[sala\]\.laboratorio/);
    assert.match(mapa, /state\.mcdt\.resultados\[sala\]\.imagem/);
    assert.match(mapa, /automaticamente nos próximos atendimentos/);
});
