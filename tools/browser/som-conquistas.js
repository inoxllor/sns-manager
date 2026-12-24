// Som: ambiente só com o turno a correr, botão de silêncio que fica guardado. Medalhas: relatório e galeria.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `som e medalhas ${nome}` });
        await novoJogo(page);
        const ambiente = () => page.evaluate(() => !!audio?.ambiente);
        assert.equal(await ambiente(), false, `${nome}: há som antes do turno.`);
        await page.locator('#btn-turno').click();
        assert.equal(await ambiente(), true, `${nome}: falta o ambiente com o turno a correr.`);
        await page.locator('#btn-turno').click();
        assert.equal(await ambiente(), false, `${nome}: o ambiente continua em pausa.`);
        await page.evaluate(() => Object.keys(SONS).forEach(tocarSom)); // nenhum som dá erro

        const botao = page.locator('#btn-som');
        if (viewport.width < 820) await page.locator('#btn-mais').click();
        await botao.click();
        assert.equal(await botao.getAttribute('aria-pressed'), 'false');
        assert.equal(await page.evaluate(() => volumeSom()), 0);
        await page.evaluate(() => {
            alternarMais(false);
            retomarSimulacao();
        });
        assert.equal(await ambiente(), false, `${nome}: o ambiente toca com o som desligado.`);

        await page.evaluate(() => {
            pausarSimulacao();
            while (state.shiftMinutes < state.shiftDuration || criticosPorEstabilizar()) passoSimulacao();
            concluirTurno();
        });
        const relatorio = page.locator('#relatorio-overlay');
        verificar(
            (await relatorio.locator('.medalhas-novas').innerText()).includes('Ainda cá estou'),
            `${nome}: falta a medalha no relatório.`,
        );
        if (captura) await captura(`medalha-relatorio-${nome}`, page);
        await relatorio.locator('.btn-success').click();
        await page.evaluate(() => switchTab('ranking'));
        verificar((await page.locator('#medalhas-lista .ganha').count()) >= 1, `${nome}: a galeria está vazia.`);
        verificar(
            !(await page.locator('#medalhas-lista').innerText()).includes('Caixa de cartão'),
            `${nome}: uma medalha secreta está à vista.`,
        );
        const largura = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        verificar(largura <= 1, `${nome}: a página transborda ${largura}px.`);
        if (captura) await captura(`medalhas-galeria-${nome}`, page);

        // A escolha do som e as medalhas ficam no browser
        await page.reload({ waitUntil: 'load' });
        verificar((await botao.textContent()).includes('desligado'), `${nome}: a escolha do som perdeu-se.`);
        verificar(await page.evaluate(() => !!lerConquistas()['primeiro-turno']), `${nome}: as medalhas perderam-se.`);
        await page.context().close();
    }
};
