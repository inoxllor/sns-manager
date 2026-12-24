// Fase 2: um só controlo para iniciar, pausar e retomar, sempre igual ao estado do temporizador.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

const ler = (page) =>
    page.evaluate(() => ({
        texto: document.getElementById('btn-turno-texto').textContent,
        estado: document.getElementById('turno-estado').textContent,
        ativos: window.temporizadores.size,
        timer: state.timerId !== null,
        minutos: state.shiftMinutes,
    }));

async function confirmar(page, momento, texto, estado, temporizadores) {
    const s = await ler(page);
    assert.deepEqual([s.texto, s.estado], [texto, estado], `${momento}: botão ou estado errado.`);
    assert.equal(s.ativos, temporizadores, `${momento}: temporizadores ativos.`);
    assert.equal(s.timer, temporizadores === 1, `${momento}: state.timerId não corresponde ao temporizador.`);
    return s;
}

// Conta os setInterval vivos, para apanhar temporizadores duplicados ou esquecidos
const contarTemporizadores = () => {
    window.temporizadores = new Set();
    const criar = window.setInterval.bind(window);
    const limpar = window.clearInterval.bind(window);
    window.setInterval = (...args) => {
        const id = criar(...args);
        window.temporizadores.add(id);
        return id;
    };
    window.clearInterval = (id) => {
        window.temporizadores.delete(id);
        limpar(id);
    };
};

module.exports = async function percursoTurno({ browser, url, erros }) {
    for (const movel of [false, true]) {
        const nome = movel ? 'turno mobile' : 'turno desktop';
        const contexto = movel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : {};
        const page = await abrirPagina({ browser, url, erros, nome, contexto });
        await page.addInitScript(contarTemporizadores);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await novoJogo(page);
        // Intervalos longos: o relógio só anda quando o teste chama tickSimulacao()
        const botao = page.locator('#btn-turno');
        const acionar = () => (movel ? botao.tap() : botao.click());
        await page.evaluate(() => {
            state.speed = 100000;
        });

        await confirmar(page, `${nome}, antes`, 'Iniciar turno', 'Turno parado', 0);
        verificar((await page.locator('#allocation-form > *').count()) === 6, 'A alocação não aparece num jogo novo.');
        verificar((await page.locator('#btn-start, #btn-play, #btn-pausa').count()) === 0, 'Há controlos de turno duplicados.');
        const caixa = await botao.boundingBox();
        verificar(caixa.height >= 44, `${nome}: o botão principal tem menos de 44 px de altura.`);

        await acionar();
        await confirmar(page, `${nome}, iniciado`, 'Pausar', 'Turno em curso', 1);
        await acionar();
        await confirmar(page, `${nome}, em pausa`, 'Retomar', 'Em pausa', 0);

        // Mudar a velocidade em pausa não retoma; retomar usa a velocidade nova
        await page.locator('.speed-btn[data-speed="500"]').click();
        await confirmar(page, `${nome}, velocidade em pausa`, 'Retomar', 'Em pausa', 0);
        assert.equal(await page.locator('.speed-btn[aria-pressed="true"]').getAttribute('data-speed'), '500');
        await acionar();
        const a = await confirmar(page, `${nome}, retomado`, 'Pausar', 'Turno em curso', 1);
        await page.waitForFunction((m) => state.shiftMinutes > m, a.minutos);
        for (const v of ['1000', '250', '500']) await page.locator(`.speed-btn[data-speed="${v}"]`).click();
        await confirmar(page, `${nome}, velocidade a correr`, 'Pausar', 'Turno em curso', 1);
        await page.evaluate(() => alterarVelocidade(100000));

        // Janelas: param o turno e só retomam o que elas pararam
        for (const [abrir, fechar] of [
            ['abrirAjuda', 'fecharAjuda'],
            ['abrirPreferencias', 'fecharPreferencias'],
            ['abrirMenuInicial', 'fecharMenuInicial'],
        ]) {
            await page.evaluate((f) => window[f](), abrir);
            await confirmar(page, `${nome}, ${abrir}`, 'Retomar', 'Em pausa', 0);
            await page.evaluate((f) => window[f](), fechar);
            await confirmar(page, `${nome}, ${fechar}`, 'Pausar', 'Turno em curso', 1);
        }

        // Pausa inteligente: mantém-se depois de abrir e fechar a ajuda, e o mesmo botão retoma
        await page.evaluate(() => {
            state.turno.pausaInteligenteDisparada = false;
            state.flow.admissao = 200;
            tickSimulacao();
        });
        await confirmar(page, `${nome}, pausa inteligente`, 'Retomar', 'Pausa automática', 0);
        await page.evaluate(() => {
            abrirAjuda();
            fecharAjuda();
        });
        await confirmar(page, `${nome}, pausa inteligente depois da ajuda`, 'Retomar', 'Pausa automática', 0);
        await acionar();
        await page.evaluate(() => {
            state.flow.admissao = 0;
            tickSimulacao();
        });
        await confirmar(page, `${nome}, retoma da pausa inteligente`, 'Pausar', 'Turno em curso', 1);

        if (!movel) {
            // Teclado: espaço fora dos controlos, e no próprio botão sem disparar duas vezes
            await page.evaluate(() => document.activeElement.blur());
            await page.keyboard.press('Space');
            await confirmar(page, 'espaço pausa', 'Retomar', 'Em pausa', 0);
            await botao.focus();
            await page.keyboard.press('Space');
            await confirmar(page, 'espaço no botão retoma', 'Pausar', 'Turno em curso', 1);
            await page.keyboard.press('Enter');
            await confirmar(page, 'Enter no botão pausa', 'Retomar', 'Em pausa', 0);
            await page.keyboard.press('Enter');
        }

        // Gravação com turno em curso: volta a correr com um só temporizador; em pausa, volta em pausa
        await page.evaluate(() => {
            salvarJogo();
            carregarJogoSalvo();
            carregarJogoSalvo();
        });
        await confirmar(page, `${nome}, carregado a correr`, 'Pausar', 'Turno em curso', 1);
        await acionar();
        await page.evaluate(() => salvarJogo());
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('#btn-load-game').click();
        await confirmar(page, `${nome}, carregado em pausa`, 'Retomar', 'Em pausa', 0);
        await acionar();

        // Fim do turno
        await page.evaluate(() => {
            while (state.shiftRunning) {
                if (state.pausado) retomarSimulacao();
                tickSimulacao();
            }
        });
        await confirmar(page, `${nome}, terminado`, 'Iniciar turno', 'Turno parado', 0);
        await page.keyboard.press('Space'); // com o relatório aberto o espaço não inicia outro turno
        await page.evaluate(() => fecharRelatorio());
        await confirmar(page, `${nome}, relatório fechado`, 'Iniciar turno', 'Turno parado', 0);
        await acionar();
        await confirmar(page, `${nome}, turno seguinte`, 'Pausar', 'Turno em curso', 1);

        // Novo jogo a meio de um turno larga o temporizador
        await page.evaluate(() => {
            abrirMenuInicial();
            iniciarNovoJogo();
        });
        await confirmar(page, `${nome}, novo jogo a meio`, 'Iniciar turno', 'Turno parado', 0);
        await page.context().close();
    }
};
