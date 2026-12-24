// Desafio do dia: joga-se a partir do menu sem tocar nos jogos gravados, dá resultado para partilhar e volta ao menu.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `desafio do dia ${nome}` });
        // Um jogo a meio: grava-se no espaço dele antes de começar o desafio
        await novoJogo(page);
        await page.evaluate(() => {
            simularTurnoCompleto();
            state.budget = 123456;
            abrirMenuInicial();
        });
        const cartao = page.locator('#desafio-dia');
        await cartao.getByRole('button', { name: 'Jogar o desafio' }).click();
        verificar(!(await page.locator('#main-menu-overlay').isVisible()), `${nome}: o menu não fechou.`);
        verificar(await page.locator('#cenario-badge').isVisible(), `${nome}: falta o nome do desafio.`);
        const hospital = await page.evaluate(() => state.hospitalId);

        const jogar = () =>
            page.evaluate(() => {
                state.speed = 1;
                iniciarTurno();
                pausarSimulacao();
                while (state.shiftMinutes < state.shiftDuration || criticosPorEstabilizar()) passoSimulacao();
                concluirTurno();
            });
        await jogar();
        const relatorio = page.locator('#relatorio-overlay');
        verificar(await relatorio.isVisible(), `${nome}: o relatório não abriu.`);
        assert.equal(await relatorio.locator('.desafio-metas li').count(), 5);
        verificar((await relatorio.innerText()).includes('teu resultado de hoje'), `${nome}: falta dizer que é o resultado oficial.`);
        const fora = await relatorio.locator('.menu-card').evaluate((e) => e.scrollWidth - e.clientWidth);
        verificar(fora <= 1, `${nome}: o relatório transborda ${fora}px.`);
        if (captura) await captura(`desafio-resultado-${nome}`, page);

        // Copiar o resultado (área de transferência simulada: em file:// o browser recusa a verdadeira)
        await page.evaluate(() => {
            Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => (window.copiado = t) }, configurable: true });
            Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
        });
        await relatorio.getByRole('button', { name: 'Partilhar resultado' }).click();
        await page.waitForFunction(() => window.copiado?.includes('SNS Manager · Desafio n.º'));

        // Fechar volta ao menu, com o resultado à vista e o jogo gravado intacto
        await relatorio.locator('.btn-success').click();
        verificar(await page.locator('#main-menu-overlay').isVisible(), `${nome}: devia voltar ao menu.`);
        verificar((await cartao.innerText()).includes('pontos'), `${nome}: falta o resultado no menu.`);
        if (captura) await captura(`desafio-menu-${nome}`, page);
        await page.locator('#btn-load-game').click();
        assert.equal(await page.evaluate(() => state.budget), 123456);
        verificar(await page.evaluate(() => !state.cenario && state.tarefeirosAuto), `${nome}: o desafio passou para o jogo gravado.`);

        // Segunda tentativa: mesmo desafio, conta como treino
        await page.evaluate(() => abrirMenuInicial());
        await cartao.getByRole('button', { name: 'Treinar outra vez' }).click();
        assert.equal(await page.evaluate(() => state.hospitalId), hospital);
        await jogar();
        verificar((await relatorio.innerText()).includes('Treino.'), `${nome}: a segunda tentativa devia ser treino.`);
        await page.context().close();
    }
};
