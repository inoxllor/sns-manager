// Calendário: a data no cabeçalho, as épocas no cartão "Próximas horas" e nada nos cenários.
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `calendário ${nome}` });
        await novoJogo(page);
        verificar((await page.locator('#data-cartao').innerText()) === 'Segunda, março', `${nome}: data inicial errada.`);
        await page.evaluate(() => {
            state.turnCount = 14 * 3 + 7;
            atualizarUI();
        });
        const cartao = page.locator('#calendario-turno');
        const texto = await cartao.innerText();
        verificar(texto.includes('Santos Populares') && texto.includes('mais 18% de doentes'), `${nome}: falta a época do turno.`);
        verificar(texto.includes('no turno a seguir'), `${nome}: falta o aviso da época seguinte.`);
        const largura = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        verificar(largura <= 1, `${nome}: a página transborda ${largura}px.`);
        if (captura) await captura(`calendario-${nome}`, page);
        await page.evaluate(() => {
            iniciarCenario('gripe');
            atualizarUI();
        });
        verificar((await cartao.locator('li').count()) === 0, `${nome}: um cenário não devia ter calendário.`);
        await page.context().close();
    }
};
