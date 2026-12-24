// Fase 6: escolher o objetivo do turno, segui-lo, ver o resultado e a progressão, no computador e no telemóvel.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `objetivos ${nome}` });
        await novoJogo(page);
        const opcoes = page.locator('#objetivo-turno .objetivo-opcao');
        assert.equal(await opcoes.count(), 3);

        // Com o teclado: escolhe o segundo e o foco fica no mesmo botão
        await opcoes.nth(1).focus();
        await page.keyboard.press('Enter');
        assert.equal(await opcoes.nth(1).getAttribute('aria-pressed'), 'true');
        verificar(await opcoes.nth(1).evaluate((b) => b === document.activeElement), `${nome}: o foco perdeu-se ao escolher.`);
        const texto = await opcoes.nth(1).locator('span').innerText();

        // Em turno: só o escolhido, com o andamento
        await page.locator('#btn-turno').click();
        await page.evaluate(() => {
            pausarSimulacao();
            for (let i = 0; i < 12; i++) passoSimulacao();
            atualizarUI();
        });
        assert.equal(await opcoes.count(), 0);
        verificar(
            (await page.locator('#objetivo-turno').innerText()).includes(texto.slice(2)),
            `${nome}: o objetivo escolhido não aparece no turno.`,
        );
        verificar(
            await page
                .getByText(/no bom caminho|em risco/)
                .first()
                .isVisible(),
            `${nome}: falta o andamento do objetivo.`,
        );

        // No fecho: resultado no relatório e propostas novas
        await page.evaluate(() => {
            while (state.shiftMinutes < state.shiftDuration) passoSimulacao();
            concluirTurno();
        });
        verificar(
            await page
                .locator('.rel-desafios')
                .getByText(/Objetivo (cumprido|falhado|sem efeito)/)
                .isVisible(),
            `${nome}: falta o resultado.`,
        );
        await page.locator('#relatorio-overlay .btn-success').click();
        assert.equal(await opcoes.count(), 3);

        // Progressão no Gabinete, sem nada fora do ecrã, e igual depois de gravar e carregar
        await page.evaluate(() => {
            for (let i = 0; i < 8; i++) simularTurnoCompleto();
            switchTab('gabinete');
            atualizarUI();
        });
        const cartao = page.locator('#gabinete-desafios');
        verificar((await cartao.locator('[role="progressbar"]').count()) >= 4, `${nome}: faltam as barras de progresso.`);
        const largura = await cartao.evaluate((e) => e.scrollWidth - e.clientWidth);
        verificar(largura <= 1, `${nome}: o cartão dos desafios transborda ${largura}px.`);
        if (captura) {
            await cartao.scrollIntoViewIfNeeded();
            await captura(`objetivos-${nome}`, page);
        }
        const antes = await cartao.innerText();
        await page.evaluate(() => {
            salvarJogo(true);
            state.desafios = desafiosVazio();
            carregarJogoSalvo();
            switchTab('gabinete');
            atualizarUI();
        });
        assert.equal(await cartao.innerText(), antes);
        await page.context().close();
    }
};
