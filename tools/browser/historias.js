// Doentes com história: a janela abre a meio do turno e para o jogo, decide-se, fica pendente se se fechar,
// e aparece no relatório e no Gabinete. No computador e no telemóvel.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `histórias ${nome}` });
        await novoJogo(page);
        // Uma cena marcada para o primeiro passo do turno
        await page.evaluate(() => {
            state.speed = 100;
            iniciarTurno();
            state.historias.marcada = { id: 'dona-amelia', cena: 'inicio', minuto: 15 };
        });
        const janela = page.locator('#historia-overlay');
        await janela.waitFor({ state: 'visible' });
        verificar(await page.evaluate(() => state.pausado), `${nome}: o turno não parou com a janela aberta.`);
        verificar(
            await page.evaluate(() => document.activeElement.id === 'historia-overlay'),
            `${nome}: o foco devia ficar na janela, não numa opção.`,
        );
        const opcoes = janela.locator('.historia-opcoes button');
        assert.equal(await opcoes.count(), 3);
        const fora = await janela.locator('.menu-card').evaluate((e) => e.scrollWidth - e.clientWidth);
        verificar(fora <= 1, `${nome}: a janela transborda ${fora}px.`);
        if (captura) await captura(`historia-caso-${nome}`, page);

        // Escape adia: o turno continua e o caso fica à vista na Urgência
        await page.keyboard.press('Escape');
        verificar(!(await janela.isVisible()), `${nome}: Escape não fechou.`);
        verificar(await page.evaluate(() => !state.pausado && !!state.historias.ativa), `${nome}: adiar não retomou o turno.`);
        await page.evaluate(() => pausarSimulacao());
        verificar(await page.locator('#historia-card').isVisible(), `${nome}: falta o caso pendente.`);
        await page.getByRole('button', { name: 'Ver o caso e decidir' }).click();
        await opcoes.first().click();
        verificar((await janela.innerText()).includes('assistente social'), `${nome}: falta o desfecho.`);
        if (captura) await captura(`historia-desfecho-${nome}`, page);
        await page.keyboard.press('Enter');
        verificar(!(await janela.isVisible()), `${nome}: o desfecho não fechou.`);
        verificar(await page.locator('#historia-card').isHidden(), `${nome}: o caso decidido continua pendente.`);
        verificar(await page.evaluate(() => state.pausado), `${nome}: a pausa do jogador perdeu-se.`);

        await page.evaluate(() => {
            while (state.shiftMinutes < state.shiftDuration || criticosPorEstabilizar()) passoSimulacao();
            concluirTurno();
        });
        verificar((await page.locator('.rel-historias').innerText()).includes('Dona Amélia'), `${nome}: falta no relatório.`);
        await page.locator('#relatorio-overlay .btn-success').click();
        await page.evaluate(() => switchTab('gabinete'));
        verificar((await page.locator('#gabinete-historias').innerText()).includes('continua'), `${nome}: falta no Gabinete.`);
        await page.context().close();
    }
};
