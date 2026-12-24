// Rede regional: pedir ajuda durante o turno na Urgência e responder a um vizinho no Gabinete.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `rede ${nome}` });
        await novoJogo(page);
        const cartao = page.locator('.rede-card');
        await cartao.locator('summary').click();
        assert.equal(await cartao.locator('button:not([disabled])').count(), 0, `${nome}: fora do turno não se pede ajuda.`);
        await page.evaluate(() => {
            iniciarTurno();
            pausarSimulacao();
            state.rooms.amarelo.current = 8;
            state.internamento.aguardam.amarelo = 3;
            atualizarUI();
        });
        await cartao.getByRole('button', { name: 'Transferir 3' }).first().click();
        assert.equal(await page.evaluate(() => state.rooms.amarelo.current), 5);
        await cartao.getByRole('button', { name: 'Desviar ambulâncias' }).first().click();
        verificar((await cartao.innerText()).includes('A desviar para'), `${nome}: falta o desvio em curso.`);
        const largura = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        verificar(largura <= 1, `${nome}: a página transborda ${largura}px.`);
        if (captura) {
            await cartao.scrollIntoViewIfNeeded();
            await captura(`rede-urgencia-${nome}`, page);
        }
        await page.evaluate(() => {
            while (state.shiftMinutes < state.shiftDuration || criticosPorEstabilizar()) passoSimulacao();
            concluirTurno();
            state.rede.pedido = { id: 'equipa', vizinho: state.rede.vizinhos[0].id };
            atualizarUI();
        });
        verificar(
            (await page.locator('#relatorio-overlay').innerText()).includes('3 doentes transferidos'),
            `${nome}: falta no relatório.`,
        );
        await page.locator('#relatorio-overlay .btn-success').click();
        await page.evaluate(() => switchTab('gabinete'));
        const gabinete = page.locator('#gabinete-rede');
        if (captura) {
            await gabinete.scrollIntoViewIfNeeded();
            await captura(`rede-gabinete-${nome}`, page);
        }
        await gabinete.getByRole('button', { name: 'Dispensar uma equipa' }).click();
        verificar((await gabinete.innerText()).includes('Mandaste-lhes uma equipa'), `${nome}: falta na memória do vizinho.`);
        verificar((await gabinete.innerText()).includes('Mandaste-lhes 3 doentes'), `${nome}: falta a transferência na memória.`);
        await page.context().close();
    }
};
