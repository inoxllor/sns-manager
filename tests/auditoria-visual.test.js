// Verifica que a auditoria visual usa capturas reais produzidas pelo Chromium.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ler = (ficheiro) => fs.readFileSync(path.join(__dirname, '..', ficheiro), 'utf8');
const ci = ler('.github/workflows/ci.yml');
const auditoria = ler('.github/workflows/auditoria-visual.yml');
const browser = ler('tools/testar-browser.js');

test('a CI publica capturas reais apenas depois de o teste de browser passar', () => {
    assert.match(ci, /id: browser_test/);
    assert.match(ci, /steps\.browser_test\.outcome == 'success'/);
    assert.match(ci, /name: browser-capturas/);
    assert.match(ci, /path: browser-capturas\/\*\.jpg/);
});

test('o browser captura Comando, Retro, Hospital e mobile', () => {
    for (const nome of ['00-menu', '01-inicio', '04-retro', '05-hospital', '07-mobile']) {
        assert.ok(browser.includes(nome), `Captura em falta: ${nome}`);
    }
});

test('a auditoria envia imagens reais ao Gemini e é consultiva', () => {
    assert.match(auditoria, /actions\/download-artifact/);
    assert.match(auditoria, /inline_data/);
    assert.match(auditoria, /--rawfile data/);
    assert.match(auditoria, /--data-binary/);
    assert.ok(auditoria.includes('gemini-flash-lite-latest gemini-3.8-flash gemini-flash-latest'));
    assert.ok(auditoria.includes('if [ "$sucessos" -eq 0 ]; then exit 1; fi'));
    assert.match(auditoria, /Auditoria parcial/);
    assert.match(auditoria, /http_code.*2\?\?/);
    assert.match(auditoria, /Gemini HTTP/);
    assert.ok(auditoria.indexOf('case "$nome"') < auditoria.indexOf('count=$((count + 1))'));
    assert.match(auditoria, /gemini-visual-request/);
    assert.match(auditoria, /base64 -w 0/);
    assert.match(auditoria, /mime_type:"image\/jpeg"/);
    assert.match(auditoria, /capturas\/\*\.jpg/);
    assert.match(auditoria, /01-inicio\.jpg\|02-mapa-turno-1\.jpg\|04-retro\.jpg\|05-hospital\.jpg\|07-mobile\.jpg/);
    assert.match(auditoria, /GEMINI_API_KEY/);
    assert.match(auditoria, /não alteram código nem bloqueiam a CI/);
    assert.match(auditoria, /push:/);
    assert.match(auditoria, /gh run list.*--workflow ci\\.yml.*--commit/);
    assert.match(auditoria, /steps\\.localizar\\.outputs\\.run_id/);
    assert.doesNotMatch(auditoria, /workflow_run:/);
});
