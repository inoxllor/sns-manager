// Regressão do guia de jogo: conteúdo actual, navegação e acessibilidade básica.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'sns-manager.html'), 'utf8');
const main = fs.readFileSync(path.join(__dirname, '..', 'js', 'main.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'sns-manager.css'), 'utf8');

test('a ajuda apresenta um percurso rápido e as fases de gestão', () => {
    for (const texto of [
        'Primeiro turno: começa por aqui',
        'Abre o Mapa tático',
        'Lê o gargalo',
        'Fecha o turno',
        'Durante o turno',
        'Entre turnos: gestão e planeamento',
    ]) {
        assert.ok(html.includes(texto), `Falta no guia: ${texto}`);
    }
});

test('a ajuda explica pausa inteligente e circuito MCDT sem promessas individuais', () => {
    for (const texto of ['Pausa inteligente e acção correctiva', 'fila MCDT', 'alerta de atraso', 'resultados disponíveis']) {
        assert.ok(html.includes(texto), `Falta no guia: ${texto}`);
    }
    assert.ok(html.includes('não representam diagnósticos nem garantem um desfecho individual'));
});

test('a ajuda é um diálogo acessível e tem navegação por secções', () => {
    assert.match(html, /id="help-overlay"[^>]*role="dialog"/);
    assert.match(html, /aria-modal="true"/);
    assert.match(html, /aria-labelledby="help-title"/);
    assert.match(html, /aria-label="Índice da ajuda"/);
    assert.match(html, /href="#help-primeiro-turno"/);
    assert.match(css, /\.help-card[\s\S]*max-height/);
    assert.match(css, /@media \(max-width: 600px\)/);
    assert.match(css, /:focus-visible/);
});

test('a ajuda gere Escape, foco por teclado e restaura o foco ao fechar', () => {
    assert.match(main, /function gerirTecladoAjuda\(evento\)/);
    assert.match(main, /evento\.key === 'Escape'/);
    assert.match(main, /evento\.shiftKey/);
    assert.match(main, /elementoAntesAjuda\.focus\(\)/);
    assert.match(main, /if \(!pausaManual\) retomarSimulacao\(\)/);
    assert.doesNotThrow(() => new vm.Script(main, { filename: 'js/main.js' }));
});
