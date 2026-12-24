// Funções partilhadas pelos percursos de browser (tools/browser/*.js, corridos por tools/testar-browser.js).
const assert = require('node:assert/strict');

// Abre uma página nova e isolada (localStorage próprio) e recolhe os erros da consola e da página.
async function abrirPagina({ browser, url, erros, contexto = {}, nome = 'página' }) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...contexto });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`));
    page.on('console', (m) => {
        if (m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text())) erros.push(`${nome}: ${m.text()}`);
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof state === 'object' && document.querySelectorAll('#select-hospital option').length > 0);
    return page;
}

async function novoJogo(page) {
    await page.evaluate(() => iniciarNovoJogo());
}

const verificar = (condicao, mensagem) => assert.ok(condicao, mensagem);

module.exports = { abrirPagina, novoJogo, verificar };
