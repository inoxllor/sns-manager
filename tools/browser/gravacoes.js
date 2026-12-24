// Menu: tema claro e nome inicial, e os três espaços de gravação.
const assert = require('node:assert/strict');
const { abrirPagina, verificar } = require('./comum.js');

module.exports = async ({ browser, url, erros, captura }) => {
    for (const viewport of [
        { width: 1440, height: 900 },
        { width: 360, height: 740 },
    ]) {
        const nome = `${viewport.width}px`;
        const page = await abrirPagina({ browser, url, erros, contexto: { viewport }, nome: `gravações ${nome}` });
        const linha = (n) => page.locator(`.gravacao[data-espaco="${n}"]`);
        const hospital = (n) => page.evaluate((e) => lerEspaco(e)?.directorName ?? null, n);
        const jogarNovo = async (diretor) => {
            await page.locator('#input-director-name').fill(diretor);
            await page.locator('#btn-novo-jogo').click();
        };
        const abrirMenu = () => page.evaluate(() => abrirMenuInicial());

        // Primeira visita: claro, nome proposto e editável, sem lista de gravações vazia
        assert.equal(await page.locator('body').getAttribute('class'), 'theme-hospital');
        assert.equal(await page.locator('#input-director-name').inputValue(), 'Dr. Sousa Martins');
        verificar(!(await page.locator('#menu-gravacoes').isVisible()), `${nome}: a primeira visita mostra gravações.`);

        // Três jogos novos ocupam três espaços
        for (const n of [1, 2, 3]) {
            await jogarNovo(`Diretor ${n}`);
            await page.evaluate(() => salvarJogo());
            assert.equal(await hospital(n), `Diretor ${n}`);
            await abrirMenu();
        }

        // O quarto pergunta qual se substitui, e só substitui ao segundo toque
        await jogarNovo('Diretor 4');
        verificar(await page.locator('#gravacoes-aviso').isVisible(), `${nome}: não avisa que os três espaços estão ocupados.`);
        await linha(2).getByRole('button', { name: 'Substituir' }).click();
        verificar(await page.locator('#main-menu-overlay').isVisible(), `${nome}: substituiu sem confirmar.`);
        await linha(2).getByRole('button', { name: 'Substituir mesmo?' }).click();
        verificar(!(await page.locator('#main-menu-overlay').isVisible()), `${nome}: o jogo novo não abriu.`);
        assert.equal(await hospital(2), 'Diretor 2', 'A gravação antiga desapareceu antes de o jogo novo gravar.');
        await page.evaluate(() => salvarJogo(true));
        assert.deepEqual([await hospital(1), await hospital(2), await hospital(3)], ['Diretor 1', 'Diretor 4', 'Diretor 3']);

        // Apagar, e guardar o jogo aberto no espaço livre
        await abrirMenu();
        await linha(3).getByRole('button', { name: 'Apagar' }).click();
        await linha(3).getByRole('button', { name: 'Apagar mesmo?' }).click();
        assert.equal(await hospital(3), null);
        await linha(3).getByRole('button', { name: 'Guardar aqui' }).click();
        assert.equal(await hospital(3), 'Diretor 4');
        verificar(/em uso/.test(await linha(3).textContent()), `${nome}: o espaço novo não ficou em uso.`);
        await captura(`gravacoes-${nome}`, page);

        // Carregar outro espaço, e o tema escolhido continua depois de reabrir
        await linha(1).getByRole('button', { name: 'Carregar' }).click();
        assert.equal(await page.evaluate(() => state.directorName), 'Diretor 1');
        await page.evaluate(() => mudarTema('theme-grafite'));
        await page.reload();
        assert.equal(await page.locator('body').getAttribute('class'), 'theme-grafite');
        verificar(/^Continuar/.test(await page.locator('#btn-load-game').textContent()), `${nome}: falta o botão Continuar.`);
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        verificar(sobra <= 0, `${nome}: o menu alarga a página.`);
        await page.context().close();
    }

    // Quem já jogava antes: um só jogo gravado, sem data, com o seu tema escuro
    const page = await abrirPagina({ browser, url, erros, nome: 'gravações antigas' });
    await page.evaluate(() => {
        localStorage.clear();
        localStorage.setItem('sns_manager_save', JSON.stringify({ ...state, timerId: null, turnCount: 5, theme: 'theme-noite' }));
    });
    await page.reload();
    assert.equal(await page.locator('body').getAttribute('class'), 'theme-noite');
    await page.locator('#btn-load-game').click();
    assert.equal(await page.evaluate(() => state.turnCount), 5);
    await page.context().close();
};
