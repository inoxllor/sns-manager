// Polimento da interface: menu com a ação principal à vista, mapa no primeiro ecrã, salas clicáveis,
// indicadores que mostram ganhos e perdas, e relatório sem avisos por cima.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 1024, height: 768 },
        { width: 390, height: 844 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `polimento ${nome}` });
        const caixa = (sel) => page.locator(sel).boundingBox();

        // Menu: o botão de jogar vê-se sem deslocar
        const jogar = await caixa('#btn-novo-jogo');
        verificar(jogar.y + jogar.height <= viewport.height, `${nome}: o botão de começar está fora do ecrã.`);
        await captura(`polimento-menu-${nome}`, page);
        await novoJogo(page);
        assert.equal(await page.locator('.kpi-variacao').count(), 0, `${nome}: começar um jogo mostrou um ganho que não existe.`);

        if (viewport.width === 1440) {
            await page.evaluate(() => document.fonts.ready.then(() => atualizarUI()));
            const mapa = await caixa('#ed-map');
            verificar(
                mapa.y + mapa.height <= viewport.height + 10,
                `${nome}: o mapa não cabe no primeiro ecrã (de ${Math.round(mapa.y)} a ${Math.round(mapa.y + mapa.height)} px).`,
            );
            verificar(
                !(await page.locator('#ed-map').evaluate((m) => m.classList.contains('planta-estreita'))),
                'O mapa usou a planta estreita.',
            );
        }

        // Gabinete abre na caixa de entrada e a Liga mostra os pontos sem deslizar a tabela
        await page.evaluate(() => switchTab('gabinete'));
        const entrada = await caixa('#gabinete-caixa');
        const estado = await caixa('.director-overview');
        verificar(
            entrada.y < estado.y && entrada.y + entrada.height <= viewport.height,
            `${nome}: a caixa de entrada não está primeiro, à vista.`,
        );
        await page.evaluate(() => switchTab('ranking'));
        const pontos = await caixa('#ranking-table-body tr:first-child td:last-child');
        verificar(pontos.x + pontos.width <= viewport.width, `${nome}: os pontos da Liga estão fora do ecrã.`);
        await page.evaluate(() => switchTab('simulacao'));

        // O cartão inteiro abre a sala, também longe do nome
        const cartao = await caixa('#room-verde');
        await page.locator('#room-verde').click({ position: { x: cartao.width - 20, y: cartao.height - 12 } });
        verificar(/Verde/.test(await page.locator('#ed-painel-estado').textContent()), `${nome}: o cartão Verdes não abriu a sala.`);
        const painel = await caixa('#ed-painel');
        verificar(painel.y >= 0 && painel.y + painel.height <= viewport.height, `${nome}: o painel da sala está fora do ecrã.`);
        await page.keyboard.press('Escape');
        verificar(!(await page.locator('#ed-painel.com-sala').count()), `${nome}: Escape não fechou o painel da sala.`);

        // Um cartão da equipa sobrevive às atualizações do ecrã: não perde o clique nem o foco
        const mesmo = await page.evaluate(() => {
            const antes = document.querySelector('#active-staff .staff-mini');
            state.staff[0].fatigue += 5;
            atualizarUI();
            return antes === document.querySelector('#active-staff .staff-mini') && antes.innerHTML.includes('fadiga 5%');
        });
        verificar(mesmo, `${nome}: o cartão da equipa foi refeito ou não se atualizou.`);

        // Fecho do turno: relatório sem avisos por cima e, ao fechar, o saldo do turno no cabeçalho
        await page.evaluate(() => {
            iniciarTurno();
            pausarSimulacao();
            for (let i = 0; i < 20; i++) mostrarToast('aviso');
            concluirTurno();
        });
        verificar(await page.locator('#relatorio-overlay').isVisible(), `${nome}: o relatório não abriu.`);
        assert.equal(await page.locator('.toast').count(), 0, `${nome}: há avisos por cima do relatório.`);
        assert.equal(await page.locator('.kpi-variacao').count(), 0, `${nome}: a variação mostrou-se atrás do relatório.`);
        await page.keyboard.press('Escape');
        verificar(/^[+−]€/.test(await page.locator('.kpi:has(#b-val) .kpi-variacao').textContent()), `${nome}: falta a variação do saldo.`);
        verificar(/^\d\d:\d\d$/.test(await page.locator('.log-hora').last().textContent()), `${nome}: o registo não usa a hora do jogo.`);
        await page.context().close();
    }

    // Com um jogo gravado, continuar é a ação principal
    const page = await abrirPagina({ browser, url, erros, nome: 'polimento continuar' });
    await novoJogo(page);
    await page.evaluate(() => salvarJogo(true));
    await page.reload();
    const continuar = page.locator('.menu-acoes button:visible').first();
    verificar(/^Continuar: .+, turno 1$/.test(await continuar.textContent()), 'O menu não propõe continuar o jogo gravado.');
    await continuar.click();
    verificar(!(await page.locator('#main-menu-overlay').isVisible()), 'Continuar não abriu o jogo.');
    await page.context().close();
};
