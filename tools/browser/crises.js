// Crise em cadeia: duas decisões no mesmo turno, com o caminho à vista e o cartão pendente em destaque.
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `crises ${nome}` });
        await novoJogo(page);
        await page.evaluate(() => {
            state.speed = 100;
            iniciarTurno();
            state.historias.vistas['ataque-informatico'] = state.turnCount;
            state.historias.marcada = { id: 'ataque-informatico', cena: 'inicio', minuto: 15 };
        });
        const janela = page.locator('#historia-overlay');
        await janela.waitFor({ state: 'visible' });
        verificar(await janela.locator('.crise-etiqueta').isVisible(), `${nome}: falta a etiqueta de crise.`);
        await janela.getByRole('button', { name: 'Reiniciar e ver se passa' }).click();
        verificar((await janela.innerText()).includes('A crise ainda não acabou'), `${nome}: falta o aviso de continuação.`);
        await page.keyboard.press('Enter');
        // A cena seguinte abre sozinha no mesmo turno
        await janela.getByRole('button', { name: 'Pagar o resgate' }).waitFor();
        verificar((await janela.locator('.crise-passos li').count()) === 1, `${nome}: falta o caminho das decisões.`);
        const fora = await janela.locator('.menu-card').evaluate((e) => e.scrollWidth - e.clientWidth);
        verificar(fora <= 1, `${nome}: a janela transborda ${fora}px.`);
        if (captura) await captura(`crise-${nome}`, page);
        await page.keyboard.press('Escape');
        await page.evaluate(() => pausarSimulacao());
        verificar((await page.locator('#historia-card').innerText()).includes('Crise à espera'), `${nome}: falta a crise pendente.`);
        await page.context().close();
    }
};
