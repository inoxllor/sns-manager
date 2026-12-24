// Fase 3: o jogo inteiro em ecrãs pequenos, com toques reais.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

const ECRAS = [
    [320, 640],
    [375, 812],
    [390, 844],
    [430, 932],
    [820, 1180],
    [1440, 900],
];

async function semOverflow(page, momento) {
    const r = await page.evaluate(() => {
        const l = document.documentElement.clientWidth;
        const visivel = (el) => el.checkVisibility({ visibilityProperty: true });
        const rola = (el) => {
            for (let p = el.parentElement; p; p = p.parentElement)
                if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return p !== document.body;
            return false;
        };
        const fora = [...document.querySelectorAll('.app *, .menu-card *')]
            .filter((el) => visivel(el) && el.getBoundingClientRect().right > l + 1 && !rola(el))
            .map((el) => el.id || el.className);
        return { largura: document.documentElement.scrollWidth, l, fora: fora.slice(0, 5) };
    });
    verificar(r.largura <= r.l && !r.fora.length, `${momento}: conteúdo fora do ecrã (${r.largura} > ${r.l}) ${r.fora.join(', ')}`);
}

// Alvos de toque visíveis com menos de 40 px em alguma direção (ligações dentro de texto não contam)
async function alvosPequenos(page, momento) {
    const maus = await page.evaluate(() =>
        [...document.querySelectorAll('button, select, .btn-cafe, summary')]
            .filter((el) => el.checkVisibility({ visibilityProperty: true }) && el.getClientRects().length)
            .map((el) => ({ el, r: el.getBoundingClientRect() }))
            .filter(({ el, r }) => r.height < (el.tagName === 'SUMMARY' ? 32 : 40) || r.width < 40)
            .map(({ el, r }) => `${el.id || el.textContent.trim().slice(0, 20)} ${Math.round(r.width)}×${Math.round(r.height)}`),
    );
    assert.deepEqual(maus.slice(0, 8), [], `${momento}: alvos de toque pequenos.`);
}

// Letra visível abaixo de 10,5 px
async function letraLegivel(page, momento) {
    const maus = await page.evaluate(() =>
        [...document.querySelectorAll('.app *:not(svg *)')]
            .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
            .filter((el) => el.checkVisibility({ visibilityProperty: true }) && Number.parseFloat(getComputedStyle(el).fontSize) < 10.5)
            .map((el) => `${el.id || el.className} ${getComputedStyle(el).fontSize}`),
    );
    assert.deepEqual([...new Set(maus)].slice(0, 6), [], `${momento}: letra demasiado pequena.`);
}

async function percorrer({ browser, url, erros, captura }, [width, height]) {
    const movel = width <= 820;
    const nome = `${width}×${height}`;
    const page = await abrirPagina({
        browser,
        url,
        erros,
        nome,
        contexto: { viewport: { width, height }, isMobile: movel, hasTouch: movel },
    });
    const tocar = (sel) => (movel ? page.locator(sel).tap() : page.locator(sel).click());
    // Mede com as fontes finais, se houver rede (as do sistema têm outra altura)
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]));
    await semOverflow(page, `${nome}, menu inicial`);
    await tocar('button[onclick="iniciarNovoJogo()"]');
    await semOverflow(page, `${nome}, novo jogo`);

    const topo = async (sel) => (await page.locator(sel).boundingBox()).y;
    verificar((await topo('#btn-turno')) < 120, `${nome}: o controlo do turno não está no topo do ecrã.`);
    if (movel) {
        const cab = await page.locator('.topbar').boundingBox();
        verificar(cab.height <= 150, `${nome}: o cabeçalho ocupa ${cab.height} px.`);
        for (const id of ['#b-val', '#rep-val', '#ranking-pos-val', '#kpi-altas', '#gargalo-bar', '#turno-registo'])
            verificar((await topo(id)) < height * 0.6, `${nome}: ${id} não está visível sem percorrer a página.`);
    }

    // Turno: iniciar, avançar, pausar
    await page.evaluate(() => {
        state.speed = 100000;
        state.autoAbrirFluxo = false;
    });
    await tocar('#btn-turno');
    await page.evaluate(() => {
        for (let i = 0; i < 12; i++) {
            if (state.pausado) retomarSimulacao();
            tickSimulacao();
        }
        if (state.pausado) retomarSimulacao();
        if (zonaSelecionada) fecharPainelMapa();
    });
    if (movel) {
        verificar((await topo('.heatmap-grid')) < height * 0.75, `${nome}: as salas não aparecem no primeiro ecrã.`);
        // As quatro vistas mostram tudo o que o computador mostra na mesma página
        for (const [vista, alvo] of [
            ['resumo', '#ops-alertas'],
            ['equipa', '#active-staff'],
            ['recursos', '#allocation-form'],
            ['mapa', '#ed-map'],
        ]) {
            await tocar(`.vistas-urgencia button[data-vista="${vista}"]`);
            verificar(await page.locator(alvo).isVisible(), `${nome}: a vista ${vista} não mostra ${alvo}.`);
            await semOverflow(page, `${nome}, vista ${vista}`);
            await alvosPequenos(page, `${nome}, vista ${vista}`);
            await letraLegivel(page, `${nome}, vista ${vista}`);
            if (width === 390) await captura(`08-mobile-${vista}`, page);
        }
        // Com scroll, o controlo do turno continua à mão
        await page.evaluate(() => window.scrollTo(0, 900));
        verificar((await topo('#btn-turno')) >= 0, `${nome}: o controlo do turno desaparece ao percorrer a página.`);
        await page.evaluate(() => window.scrollTo(0, 0));

        await tocar('#turno-registo > summary');
        verificar(await page.locator('#console-log').isVisible(), `${nome}: o Registo do turno não abre.`);
        await tocar('#turno-registo > summary');
        verificar(
            (await page.locator('#registo-ultimo').textContent()).length > 0,
            `${nome}: o registo recolhido não mostra a última linha.`,
        );
    }

    // Planta: tocar numa sala abre o painel dela, e fecha-se sem perder o mapa
    const salas = await page.evaluate(() =>
        [...document.querySelectorAll('.ed-room')].map((el) => ({ w: el.offsetWidth, h: el.offsetHeight })),
    );
    verificar(salas.length === 9 && salas.every((s) => s.w >= 80 && s.h >= 44), `${nome}: há salas demasiado pequenas para tocar.`);
    await page.locator('#edroom-laranja').scrollIntoViewIfNeeded();
    await tocar('#edroom-laranja');
    verificar(/Laranja/.test(await page.locator('#ed-painel-estado').textContent()), `${nome}: tocar na sala não abriu o painel.`);
    await semOverflow(page, `${nome}, painel da sala`);
    if (movel) {
        const [painel, barra] = [await page.locator('#ed-painel').boundingBox(), await page.locator('.nav-list').boundingBox()];
        verificar(painel.y + painel.height <= barra.y + 1, `${nome}: o painel da sala tapa a barra de navegação.`);
        verificar(painel.y >= 140, `${nome}: o painel da sala tapa o controlo do turno.`);
        if (width === 390) await captura('08-mobile-painel', page);
    }
    await tocar('#ed-painel-fechar');
    assert.equal(await page.evaluate(() => zonaSelecionada), null, `${nome}: o painel da sala não fechou.`);

    // Gargalo leva ao mapa a partir de qualquer vista
    if (movel) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await tocar('.vistas-urgencia button[data-vista="resumo"]');
        await tocar('#gargalo-bar');
        verificar(await page.locator('#ed-map').isVisible(), `${nome}: o Gargalo não abriu o mapa.`);
        // Área fechada durante o turno: explica-se em vez de não reagir
        await page.locator('.tab-btn[aria-label="Abrir Contratação"]').tap({ force: true }); // aria-disabled, mas reage
        verificar(/entre turnos/.test(await page.locator('#toast-container').textContent()), `${nome}: a área fechada não dá explicação.`);
    }

    // Fim do turno, relatório e gestão
    await page.evaluate(() => {
        while (state.shiftRunning) {
            if (state.pausado) retomarSimulacao();
            tickSimulacao();
        }
    });
    verificar(await page.locator('#relatorio-overlay').isVisible(), `${nome}: o relatório não abriu.`);
    await semOverflow(page, `${nome}, relatório`);
    await tocar('#relatorio-overlay .btn-success');
    for (const area of ['gabinete', 'mercado', 'ranking']) {
        await tocar(`.nav-list .tab-btn[onclick="switchTab('${area}')"]`);
        verificar(await page.locator(`#tab-${area}`).isVisible(), `${nome}: ${area} não abriu.`);
        await semOverflow(page, `${nome}, ${area}`);
        if (movel) await alvosPequenos(page, `${nome}, ${area}`);
        if (movel) await letraLegivel(page, `${nome}, ${area}`);
    }

    // Liderança e escalas: segunda vista do Gabinete
    await tocar('.nav-list .tab-btn[onclick="switchTab(\'gabinete\')"]');
    await tocar('.vistas-gabinete [data-vista="lideranca"]');
    verificar(await page.locator('#tab-lideranca').isVisible(), `${nome}: a escala não abriu no Gabinete.`);
    await semOverflow(page, `${nome}, escala`);
    if (movel) await alvosPequenos(page, `${nome}, escala`);
    if (movel) await letraLegivel(page, `${nome}, escala`);

    // Folha "Mais": gravar, e carregar depois de reabrir a página
    if (movel) {
        verificar(!(await page.locator('.sidebar-footer').isVisible()), `${nome}: a folha Mais devia começar fechada.`);
        await tocar('#btn-mais');
        verificar(await page.locator('#theme-selector-ingame').isVisible(), `${nome}: a folha Mais não abriu.`);
        await semOverflow(page, `${nome}, folha Mais`);
    }
    await tocar('.sidebar-actions button[onclick="salvarJogo()"]');
    if (movel) verificar(!(await page.locator('.sidebar-footer').isVisible()), `${nome}: a folha Mais não fechou depois de gravar.`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await tocar('#btn-load-game');
    assert.equal(await page.evaluate(() => state.turnCount), 1, `${nome}: o jogo gravado não foi carregado.`);
    if (movel) {
        // Rodar o ecrã troca a planta sem perder salas
        await page.evaluate(() => switchTab('tactical'));
        await page.setViewportSize({ width: height, height: width });
        await page.waitForFunction(() => document.querySelectorAll('#ed-map .ed-room').length === 9);
        await semOverflow(page, `${nome}, ecrã deitado`);
    }
    await page.context().close();
}

module.exports = async function percursoMobile(ctx) {
    await Promise.all(ECRAS.map((ecra) => percorrer(ctx, ecra)));
};
