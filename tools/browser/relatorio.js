// Fase 5: relatório em camadas, do resumo à análise, no computador e no telemóvel.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

const jogarTurnos = (page, n) =>
    page.evaluate((turnos) => {
        fecharRelatorio();
        for (let i = 0; i < turnos; i++) mostrarRelatorioTurno(simularTurnoCompleto());
        atualizarUI();
        abrirRelatorio();
    }, n);

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 320, height: 568 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `relatório ${nome}` });
        await novoJogo(page);
        await jogarTurnos(page, 1);

        // Camada 1 à vista; as outras três fechadas
        verificar(await page.locator('.rel-resumo').isVisible(), `${nome}: falta o resumo.`);
        assert.equal(await page.locator('.rel-cartao').count(), 4);
        assert.equal(await page.locator('.rel-camada').count(), 3);
        assert.equal(await page.locator('.rel-camada[open]').count(), 0);
        const texto = await page.locator('#relatorio-conteudo').innerText();
        verificar(!/undefined|NaN|null|\[object/.test(texto), `${nome}: valores por preencher no resumo.`);

        // Com um só turno não há comparação e isso é dito
        await page.locator('[data-camada="gestao"] summary').focus();
        await page.keyboard.press('Enter');
        verificar(
            await page.getByText('Ainda não há turnos suficientes').first().isVisible(),
            `${nome}: falta explicar porque não compara.`,
        );

        if (captura) await captura(`relatorio-${nome}`, page);

        // Com história: comparação, tendências e nada a transbordar
        await jogarTurnos(page, 12);
        for (const id of ['clinica', 'gestao', 'analise']) await page.locator(`[data-camada="${id}"] summary`).click();
        verificar(await page.getByText('Habitual: média dos últimos').isVisible(), `${nome}: falta a comparação com o habitual.`);
        verificar(await page.locator('#relatorio-overlay').getByText('Tendências').first().isVisible(), `${nome}: faltam as tendências.`);
        const medida = await page.evaluate(() => {
            const c = document.querySelector('.relatorio-card');
            const fora = [...c.querySelectorAll('.rel-camada-corpo > *, .rel-cartao')].filter((e) => e.scrollWidth > e.clientWidth + 1);
            return { card: c.scrollWidth - c.clientWidth, fora: fora.map((e) => e.className || e.tagName), texto: c.innerText };
        });
        verificar(
            medida.card <= 1 && !medida.fora.length,
            `${nome}: conteúdo fora do relatório: ${JSON.stringify({ ...medida, texto: '' })}`,
        );
        verificar(!/undefined|NaN|null|\[object/.test(medida.texto), `${nome}: valores por preencher nas camadas.`);

        await page.getByRole('button', { name: 'Ver os gráficos' }).click();
        verificar(await page.locator('#indicadores-tendencias').isVisible(), `${nome}: os gráficos não abriram.`);
        await page.context().close();
    }
};
