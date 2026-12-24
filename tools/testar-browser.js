// Teste de fumo da interface no browser (Chromium via Playwright).
// Uso: node tools/testar-browser.js [--capturas pasta] [--turnos 2]
// Instalação pontual: npm install --no-save --package-lock=false playwright && npx playwright install chromium
// Abre sns-manager.html por file:// e valida percursos reais: novo jogo, navegação durante o turno,
// mapa, bloqueios de gestão, fim de turno, temas, impressão, e persistência após recarregar.
// Depois corre os percursos por tema de tools/browser/ (cada um numa página isolada).
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');

const PERCURSOS = [
    'mapa',
    'turno',
    'mobile',
    'alertas',
    'relatorio',
    'objetivos',
    'perfis',
    'polimento',
    'gravacoes',
    'historias',
    'calendario',
    'obras',
    'crises',
    'desafio-dia',
    'rede',
    'som-conquistas',
];

let chromium;
try {
    ({ chromium } = require('playwright'));
} catch {
    console.error(
        'Playwright não está instalado. Executa: npm install --no-save --package-lock=false playwright && npx playwright install chromium',
    );
    process.exit(2);
}

const args = process.argv.slice(2);
const opcao = (nome, omissao) => {
    const i = args.indexOf(`--${nome}`);
    return i >= 0 ? args[i + 1] : omissao;
};
const pastaCapturas = opcao('capturas', null);
const turnos = Number(opcao('turnos', 2));
const escala = Number(opcao('escala', 1));
assert.ok(Number.isInteger(turnos) && turnos >= 1 && turnos <= 20, '--turnos deve ser um inteiro entre 1 e 20');
assert.ok(Number.isFinite(escala) && escala > 0 && escala <= 3, '--escala deve estar entre 0 e 3');

async function main() {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: escala });
    const erros = [];
    const verificar = (condicao, mensagem) => assert.ok(condicao, mensagem);
    page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
        if (m.type() === 'error') erros.push(`console: ${m.text()}`);
    });
    page.on('dialog', (d) => {
        erros.push(`diálogo inesperado: ${d.message()}`);
        d.dismiss();
    });

    const captura = async (nome, pagina = page) => {
        if (!pastaCapturas) return;
        fs.mkdirSync(pastaCapturas, { recursive: true });
        await pagina.screenshot({ path: path.join(pastaCapturas, `${nome}.jpg`), fullPage: true, type: 'jpeg', quality: 60 });
    };
    const ativo = async (id) => page.locator(`#tab-${id}`).evaluate((el) => el.classList.contains('active'));

    const url = `file://${path.resolve(__dirname, '..', 'sns-manager.html')}`;
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    verificar(await page.locator('#main-menu-overlay').isVisible(), 'O menu inicial não abriu.');
    await captura('00-menu');

    // A escolha do tema no menu deve sincronizar o tema do jogo e o selector lateral.
    await page.locator('#select-theme').selectOption('theme-retro');
    verificar((await page.locator('body').getAttribute('class')) === 'theme-retro', 'O tema Retro não foi aplicado no menu.');
    await page.locator('#select-theme').selectOption('theme-noite');
    await page.locator('#input-director-name').fill('Direcção Clínica — Teste');
    await page.evaluate(() => iniciarNovoJogo());
    await verificar(!(await page.locator('#main-menu-overlay').isVisible()), 'O menu não fechou após iniciar novo jogo.');
    await verificar((await page.locator('#hospital-name-display').textContent()) !== '', 'O nome do hospital não foi apresentado.');
    await captura('01-inicio');

    const areasPrincipais = page.locator('.nav-list[aria-label="Áreas principais"] .tab-btn:visible');
    verificar((await areasPrincipais.count()) === 4, 'A navegação principal deve apresentar exactamente quatro áreas.');
    for (const [label, id] of [
        ['Urgência ao vivo', 'simulacao'],
        ['Gabinete do Diretor', 'gabinete'],
        ['Contratação', 'mercado'],
        ['Liga SNS', 'ranking'],
    ]) {
        const botao = page.locator('.nav-list[aria-label="Áreas principais"] .tab-btn').filter({ hasText: label });
        verificar((await botao.count()) === 1, `A área principal "${label}" não foi encontrada.`);
        await botao.click();
        verificar(await ativo(id), `A área "${label}" não abriu a vista ${id}.`);
    }
    await page.evaluate(() => switchTab('simulacao'));
    verificar(await page.locator('#tab-tactical').isVisible(), 'O mapa táctico não está integrado na Urgência ao Vivo.');
    verificar(await page.locator('#tab-alocacao').isVisible(), 'A alocação de recursos não está integrada na Urgência ao Vivo.');

    verificar((await page.locator('#turno-registo').count()) === 1, 'O Registo do Turno deve existir numa única caixa.');
    verificar(
        await page
            .locator('#turno-registo')
            .evaluate((el) => el.compareDocumentPosition(document.getElementById('gargalo-bar')) & Node.DOCUMENT_POSITION_PRECEDING),
        'O Registo do Turno deve aparecer imediatamente depois da informação Gargalo.',
    );
    verificar(
        await page.locator('#turno-registo').evaluate((el) => getComputedStyle(el).position === 'sticky'),
        'O Registo do Turno deve acompanhar o scroll com posicionamento sticky.',
    );
    verificar(
        (await page.locator('#console-log').getAttribute('aria-live')) === 'polite',
        'O registo deve anunciar novas ocorrências sem interromper a leitura.',
    );
    await page.locator('#turno-registo > summary').click();
    verificar(!(await page.locator('#turno-registo').evaluate((el) => el.open)), 'O Registo do Turno deve poder ser recolhido.');
    await page.locator('#turno-registo > summary').click();
    verificar(await page.locator('#turno-registo').evaluate((el) => el.open), 'O Registo do Turno deve poder ser expandido.');

    for (let t = 1; t <= turnos; t++) {
        await page.evaluate(() => {
            state.autoAbrirFluxo = true;
            alterarVelocidade(20);
        });
        await page.locator('#btn-turno').click();
        verificar(await page.evaluate(() => state.shiftRunning), `O turno ${t} não arrancou pelo botão principal.`);

        verificar(await page.locator('#tab-tactical').isVisible(), 'O início do turno não abriu o mapa táctico.');

        // A navegação principal tem quatro áreas; o bloqueio de meta-gestão continua a ser
        // verificado através do contrato público switchTab(), não de botões internos removidos.
        await page.evaluate(() => switchTab('gabinete'));
        verificar(await ativo('simulacao'), 'Foi possível entrar no Gabinete durante o turno.');
        await page.evaluate(() => switchTab('simulacao'));
        await captura(`02-mapa-turno-${t}`);

        // Uma pausa inteligente é válida; o teste retoma-a para conseguir concluir o percurso.
        let estado = await page.evaluate(() => ({ running: state.shiftRunning, paused: state.pausado }));
        const limite = Date.now() + 60000;
        while (estado.running) {
            if (Date.now() > limite) throw new Error(`O turno ${t} não terminou dentro de 60 segundos.`);
            if (estado.paused) await page.evaluate(() => alternarPausa());
            await page.waitForTimeout(100);
            estado = await page.evaluate(() => ({ running: state.shiftRunning, paused: state.pausado }));
        }
        await page.waitForSelector('#relatorio-overlay:not([hidden])', { timeout: 10000 });
        verificar(
            await page.locator(`.nav-list[aria-label="Áreas principais"] .tab-btn[onclick="switchTab('gabinete')"]`).isEnabled(),
            'A gestão não foi reactivada no fim do turno.',
        );
        if (t === turnos) await captura('03-relatorio-final');
        console.log(`Turno ${t} concluído: tesouraria €${await page.evaluate(() => state.budget)}`);
        await page.evaluate(() => fecharRelatorio());
    }

    // Capturas dedicadas permitem auditar os três temas com o mesmo estado de jogo.
    await page.locator('#theme-selector-ingame').selectOption('theme-retro');
    verificar((await page.locator('body').getAttribute('class')) === 'theme-retro', 'O tema Retro não foi aplicado.');
    await captura('04-retro');

    await page.locator('#theme-selector-ingame').selectOption('theme-hospital');
    verificar((await page.locator('body').getAttribute('class')) === 'theme-hospital', 'O tema Hospital não foi aplicado.');
    verificar(
        (await page.locator('#theme-description').textContent()).includes('leitura diurna'),
        'A descrição do tema Hospital não foi actualizada.',
    );
    await page.emulateMedia({ media: 'print' });
    verificar(
        await page.locator('.sidebar').evaluate((el) => getComputedStyle(el).display === 'none'),
        'A navegação lateral não foi removida no modo de impressão Hospital.',
    );
    await page.emulateMedia({ media: 'screen' });
    await captura('05-hospital');

    // Liderança e escalas são uma vista dentro do Gabinete, sem entrada própria no menu lateral.
    await page.evaluate(() => switchTab('gabinete'));
    verificar(await ativo('gabinete'), 'O Gabinete do Diretor não abriu.');
    verificar((await page.locator('.sidebar').getByText('Liderança').count()) === 0, 'Liderança e escalas ainda aparecem à parte no menu.');
    verificar(!(await page.locator('#tab-lideranca').isVisible()), 'O Gabinete devia abrir nas decisões.');
    await page.locator('.vistas-gabinete').getByRole('button', { name: 'Liderança e escalas' }).click();
    verificar(await ativo('gabinete'), 'Abrir a escala saiu do Gabinete.');
    verificar(!(await page.locator('#gabinete-caixa').isVisible()), 'As decisões continuam à vista na escala.');
    verificar(await page.locator('#tab-lideranca').isVisible(), 'Liderança e escalas não estão integradas no Gabinete.');
    verificar(await page.locator('#select-chefe-medico').isVisible(), 'A gestão de chefias não está disponível no Gabinete.');

    // As restantes áreas continuam acessíveis como vistas próprias.
    for (const s of ['simulacao', 'gabinete', 'mercado', 'ranking', 'testes']) {
        await page.evaluate((id) => switchTab(id), s);
        verificar(await ativo(s), `Não foi possível abrir o separador ${s} entre turnos.`);
    }

    // A gravação tem de sobreviver a reload, preservando turno, saldo, hospital e tema.
    await page.evaluate(() => salvarJogo());
    const esperado = await page.evaluate(() => ({
        turnCount: state.turnCount,
        budget: state.budget,
        hospitalName: state.hospitalName,
        theme: state.theme,
    }));
    await page.reload();
    await page.locator('#btn-load-game').click();
    await page.waitForFunction(() => document.getElementById('main-menu-overlay').style.display === 'none');
    verificar(
        (await page.locator('#ed-map .ed-room').count()) === 9,
        'A planta não foi reconstruída com as nove salas depois de carregar o jogo.',
    );
    const recuperado = await page.evaluate(() => ({
        turnCount: state.turnCount,
        budget: state.budget,
        hospitalName: state.hospitalName,
        theme: state.theme,
    }));
    assert.deepEqual(recuperado, esperado, 'O jogo carregado não preservou o estado gravado.');
    await captura('06-jogo-carregado');

    // Em mobile a navegação pode deslocar-se horizontalmente, mas não deve alargar a página.
    await page.setViewportSize({ width: 390, height: 844 });
    const largura = await page.evaluate(() => ({
        pagina: document.documentElement.scrollWidth,
        viewport: window.innerWidth,
        nav: document.querySelector('.nav-list'),
    }));
    verificar(
        largura.pagina <= largura.viewport,
        `A página tem overflow horizontal em mobile (${largura.pagina}px > ${largura.viewport}px).`,
    );
    verificar(await page.locator('.nav-list').isVisible(), 'A navegação não está visível em mobile.');
    await page.evaluate(() => switchTab('tactical'));
    verificar((await page.locator('#ed-map .ed-room').count()) === 9, 'A planta perdeu salas ao abrir a urgência em mobile.');
    verificar(
        await page.locator('#ed-map').evaluate((el) => el.getBoundingClientRect().width > 0),
        'A planta não tem largura visível em mobile.',
    );
    await captura('07-mobile');

    const pedidos = opcao('percursos', PERCURSOS.join(',')).split(',').filter(Boolean);
    // Independentes (cada um com a sua página e o seu localStorage): correm ao mesmo tempo
    await Promise.all(
        pedidos.map(async (nome) => {
            await require(`./browser/${nome}.js`)({ browser, url, erros, captura });
            console.log(`Percurso ${nome}: concluído.`);
        }),
    );

    await browser.close();
    if (erros.length) {
        console.error(`\\n${erros.length} erro(s) no browser:`);
        for (const e of [...new Set(erros)]) console.error(`  - ${e}`);
        process.exit(1);
    }
    console.log('Percursos críticos concluídos sem erros na consola nem na página.');
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
