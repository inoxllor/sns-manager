// Teste de fumo da interface no browser (Chromium via Playwright).
// Uso: node tools/testar-browser.js [--capturas pasta] [--turnos 2]
// Abre sns-manager.html por file://, inicia um jogo, joga turnos rápidos, percorre os
// separadores e o mapa, e falha se a consola ou a página tiverem erros.
// Não corre no CI: precisa do Playwright e do Chromium instalados na máquina.
const path = require('node:path');
const fs = require('node:fs');

let chromium;
try {
    ({ chromium } = require('playwright'));
} catch {
    console.error('Playwright não está instalado nesta máquina (npm i -g playwright && npx playwright install chromium).');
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

async function main() {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: escala });
    const erros = [];
    page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
        if (m.type() === 'error') erros.push(`console: ${m.text()}`);
    });
    page.on('dialog', (d) => {
        erros.push(`diálogo inesperado: ${d.message()}`);
        d.dismiss();
    });

    const captura = async (nome) => {
        if (!pastaCapturas) return;
        fs.mkdirSync(pastaCapturas, { recursive: true });
        await page.screenshot({ path: path.join(pastaCapturas, `${nome}.png`) });
    };

    const url = `file://${path.resolve(__dirname, '..', 'sns-manager.html')}`;
    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await captura('00-menu');
    await page.evaluate(() => iniciarNovoJogo());
    await page.waitForTimeout(300);
    await captura('01-inicio');

    for (let t = 1; t <= turnos; t++) {
        await page.evaluate(() => {
            state.autoAbrirFluxo = true;
            iniciarTurno();
            alterarVelocidade(20);
        });
        await page.waitForTimeout(1500);
        if (t === 1) {
            await captura('02-mapa-durante-turno');
            const salas = await page.$$('.ed-room');
            // À velocidade do teste o turno pode fechar antes do clique: o relatório tapa então o mapa
            if (salas.length && !(await page.isVisible('#relatorio-overlay'))) {
                await salas[0].click();
                await page.waitForTimeout(200);
                await captura('03-mapa-sala-selecionada');
            }
        }
        await page.waitForFunction(() => !state.shiftRunning, null, { timeout: 60000 });
        console.log(`Turno ${t} concluído: tesouraria €${await page.evaluate(() => state.budget)}`);
        // O relatório de fecho de turno abre sozinho e tapa o ecrã até ser fechado
        await page.waitForSelector('#relatorio-overlay:not([hidden])', { timeout: 5000 });
        if (t === 2) await captura('04-relatorio-do-turno');
        await page.evaluate(() => fecharRelatorio());
    }

    const separadores = ['simulacao', 'gabinete', 'tactical', 'lideranca', 'mercado', 'alocacao', 'ranking', 'testes'];
    for (const [i, s] of separadores.entries()) {
        await page.evaluate((id) => switchTab(id), s);
        await page.waitForTimeout(250);
        await captura(`${String(10 + i)}-${s}`);
    }

    await browser.close();
    if (erros.length) {
        console.error(`\n${erros.length} erro(s) no browser:`);
        for (const e of [...new Set(erros)]) console.error(`  - ${e}`);
        process.exit(1);
    }
    console.log('Sem erros na consola nem na página.');
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
