// Obras: escolher no Gabinete, ver a sala em obras, acompanhar no relatório e inaugurar.
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `obras ${nome}` });
        await novoJogo(page);
        await page.evaluate(() => switchTab('gabinete'));
        const cartao = page.locator('#gabinete-obras');
        verificar((await cartao.locator('.obra').count()) === 6, `${nome}: faltam obras.`);
        await cartao.locator('.obra').filter({ hasText: 'Ampliar os Amarelos' }).getByRole('button', { name: 'Também de noite' }).click();
        verificar(await cartao.locator('.obra-em-curso').isVisible(), `${nome}: a obra não aparece em curso.`);
        verificar((await cartao.locator('button:not([disabled])').count()) === 0, `${nome}: devia haver só uma obra de cada vez.`);
        const largura = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        verificar(largura <= 1, `${nome}: a página transborda ${largura}px.`);
        if (captura) {
            await cartao.scrollIntoViewIfNeeded();
            await captura(`obras-${nome}`, page);
        }
        await page.evaluate(() => switchTab('simulacao'));
        verificar((await page.locator('#cap-amarelo').innerText()).endsWith('/9'), `${nome}: a sala não perdeu lugares.`);
        verificar(await page.locator('#room-amarelo .room-obra').isVisible(), `${nome}: falta o sinal de obras na sala.`);
        await page.evaluate(() => {
            for (let i = 0; i < 5; i++) mostrarRelatorioTurno(simularTurnoCompleto());
            atualizarUI();
        });
        verificar((await page.locator('.rel-obra').innerText()).includes('Obra inaugurada'), `${nome}: falta a inauguração.`);
        await page.locator('#relatorio-overlay .btn-success').click();
        verificar((await page.locator('#cap-amarelo').innerText()).endsWith('/18'), `${nome}: a sala não cresceu.`);
        verificar((await page.locator('.room-obra').count()) === 0, `${nome}: o sinal de obras ficou.`);
        await page.context().close();
    }
};
