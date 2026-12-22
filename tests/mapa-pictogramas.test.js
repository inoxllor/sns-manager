// Regressão dos pictogramas de equipa e estados operacionais do mapa.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'sns-manager.css'), 'utf8');
const mapa = fs.readFileSync(path.join(__dirname, '..', 'js', 'mapa.js'), 'utf8');

test('cada função profissional tem pictograma próprio na planta e legenda', () => {
    assert.match(mapa, /ed-prof-\$\{s\.role\}/);
    for (const role of ['medico', 'enfermeiro', 'tecnico', 'auxiliar']) {
        assert.match(css, new RegExp(`ed-prof-${role}::after`));
        assert.match(css, new RegExp(`leg-prof-${role}::after`));
    }
    assert.match(mapa, /setAttribute\('aria-label', m\.el\.title\)/);
});

test('a espera por intervenção e os estados do percurso são visualmente distintos', () => {
    assert.match(mapa, /ed-estado-pendente/);
    for (const estado of ['entrada', 'triagem', 'reanima', 'laranja', 'amarelo', 'verde', 'mcdt', 'altas']) {
        assert.match(css, new RegExp(`ed-estado-${estado}`));
    }
    assert.match(css, /ed-paciente-espera/);
});

test('a espera animada respeita movimento reduzido', () => {
    assert.match(css, /prefers-reduced-motion:\s*reduce/);
    assert.match(mapa, /reduzMovimento/);
});


test('o mapa dá feedback visual de chegada, transição, tratamento e intervenção', () => {
    for (const classe of [
        'ed-feedback-chegada',
        'ed-feedback-transicao',
        'ed-feedback-tratamento',
        'ed-feedback-intervencao',
        'ed-feedback-sala',
    ]) {
        assert.match(mapa, new RegExp(classe));
        assert.match(css, new RegExp(classe));
    }
    assert.match(mapa, /function animarFeedback\(el, classe\)/);
    assert.match(mapa, /evento\.target === el/);
});

test('os novos feedbacks não executam animações quando o utilizador reduz movimento', () => {
    assert.match(mapa, /if \(!el \|\| reduzMovimento\) return/);
    assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*?ed-feedback-sala/);
});
