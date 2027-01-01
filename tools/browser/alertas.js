// Fase 4: cada alerta leva ao sítio onde o problema se resolve, no rato e no toque.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

// Estado calmo, turno em curso e em pausa: cada caso acrescenta só o seu problema
const acalmar = (page) =>
    page.evaluate(() => {
        SALAS.forEach((s) => {
            state.rooms[s].current = 0;
            state.turno.espera[s] = { minutos: 0, saidas: 0 };
            if (state.internamento.aguardam[s] !== undefined) state.internamento.aguardam[s] = 0;
        });
        state.flow.admissao = 0;
        state.flow.triagem = 0;
        state.mcdt.fila = [];
        state.mcdt.emCurso = [];
        state.upgrades.pharmaStock = 100;
        state.staff.forEach((p) => {
            p.fatigue = 10;
            p.escala = 'servico';
        });
        if (zonaSelecionada) fecharPainelMapa();
        switchTab('simulacao');
        mudarVistaUrgencia('resumo');
        atualizarUI();
    });

const CASOS = [
    ['sector:reanima', () => (state.rooms.reanima.current = state.rooms.reanima.max), 'reanima'],
    ['sector:triagem', () => (state.flow.admissao = 40), 'triagem'],
    ['sector:laranja', () => (state.rooms.laranja.current = state.rooms.laranja.max), 'laranja'],
    [
        'mcdt',
        () => (state.mcdt.fila = [{ id: 1, sala: 'verde', exame: 'imagem', passosRestantes: 2, passosEspera: 5, alertaAtraso: true }]),
        'mcdt',
    ],
    [
        'camas',
        () => {
            state.rooms.amarelo.current = 6;
            state.internamento.aguardam.amarelo = 6;
        },
        'amarelo',
    ],
];

module.exports = async function percursoAlertas({ browser, url, erros, captura }) {
    for (const movel of [false, true]) {
        const nome = movel ? 'alertas mobile' : 'alertas desktop';
        const contexto = movel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : {};
        const page = await abrirPagina({ browser, url, erros, nome, contexto });
        const premir = async (sel) => (movel ? page.locator(sel).first().tap() : page.locator(sel).first().click());
        const alerta = (id) => `#ops-alertas li[data-id="${id}"]`;
        await novoJogo(page);
        await page.evaluate(() => {
            alterarVelocidade(100000);
            iniciarTurno();
            document.getElementById('toast-container').replaceChildren();
        });
        await acalmar(page);
        verificar(/Operações estáveis/.test(await page.locator('#ops-alertas').textContent()), `${nome}: devia começar sem alertas.`);

        for (const [id, provocar, zona] of CASOS) {
            await page.evaluate(provocar);
            await page.evaluate(() => atualizarUI());
            assert.equal(await page.locator(alerta(id)).count(), 1, `${nome}: o alerta ${id} devia aparecer uma vez.`);
            await premir(`${alerta(id)} button`);
            assert.equal(await page.evaluate(() => zonaSelecionada), zona, `${nome}: ${id} não abriu a sala certa.`);
            verificar(await page.locator('#ed-painel').isVisible(), `${nome}: ${id} não mostrou o painel da sala.`);
            await acalmar(page);
            assert.equal(await page.locator(alerta(id)).count(), 0, `${nome}: ${id} não desapareceu depois de resolvido.`);
        }

        // Os graves veem-se logo no primeiro ecrã, e o sector que o gargalo já explica não se repete
        await page.evaluate(() => {
            state.flow.admissao = limiarFilaTriagem();
            state.mcdt.fila = [{ id: 1, sala: 'verde', exame: 'imagem', passosRestantes: 2, passosEspera: 26, alertaAtraso: true }];
            atualizarUI();
            window.scrollTo(0, 0);
        });
        const topo = page.locator('#alertas-topo button');
        assert.deepEqual(await topo.allTextContents(), ['MCDT: 1 exame atrasado (até 6h30)'], `${nome}: alertas errados no topo.`);
        const caixaTopo = await topo.boundingBox();
        verificar(caixaTopo.y + caixaTopo.height < 300, `${nome}: o alerta grave não está no topo do ecrã.`);
        await premir('#alertas-topo button');
        assert.equal(await page.evaluate(() => zonaSelecionada), 'mcdt', `${nome}: o alerta do topo não abriu os exames.`);

        // Triagem sem reforço: o painel mostra o alerta e a saída que resta, e ela funciona
        await page.evaluate(() => {
            const fica = pessoalDoSector('triagem')[0].id;
            state.staff.forEach((p) => {
                if (p.role === 'enfermeiro' && p.id !== fica) p.escala = 'baixa';
            });
            selecionarZona('triagem');
            atualizarUI();
        });
        const painel = await page.locator('#ed-painel').innerText();
        verificar(/doentes na fila/.test(painel) && !/Sem alertas/.test(painel), `${nome}: o painel da triagem contradiz o alerta.`);
        await premir('#ed-painel button[onclick^="desviarAmbulanciasUI"]');
        verificar(await page.evaluate(() => !!state.rede.desvio), `${nome}: o desvio de ambulâncias não começou.`);
        await acalmar(page);
        verificar(!(await page.locator('#alertas-topo').isVisible()), `${nome}: o topo ficou com alertas já resolvidos.`);

        // Pessoas: a ficha abre, para o turno e devolve-o ao fechar
        await page.evaluate(() => {
            state.staff[0].fatigue = 90;
            state.staff[1].escala = 'baixa';
            state.staff[1].baixaTurnos = 2;
            atualizarUI();
        });
        for (const [id, indice] of [
            ['fadiga', 0],
            ['baixas', 1],
        ]) {
            await premir(`${alerta(id)} button`);
            const pessoa = await page.evaluate((i) => state.staff[i].name, indice);
            verificar((await page.locator('#ficha-conteudo').textContent()).includes(pessoa), `${nome}: ${id} não abriu a ficha certa.`);
            assert.equal(await page.evaluate(() => state.pausado), true, `${nome}: o turno não parou com a ficha aberta.`);
            await premir('.ficha-fechar');
            assert.equal(await page.evaluate(() => state.pausado), false, `${nome}: o turno não retomou ao fechar a ficha.`);
        }
        if (movel) await captura('09-alertas-mobile', page);
        await acalmar(page);

        // Farmácia: só gasta quando o jogador carrega no botão
        const saldo = await page.evaluate(() => {
            state.upgrades.pharmaStock = 20;
            atualizarUI();
            return state.budget;
        });
        await premir(`${alerta('farmacia')} button`);
        assert.deepEqual(
            await page.evaluate(() => [state.budget, state.upgrades.pharmaStock]),
            [saldo - 15000, 100],
            `${nome}: reabastecer pelo alerta falhou.`,
        );
        assert.equal(await page.locator(alerta('farmacia')).count(), 0);

        // Um problema que dura vários passos notifica uma vez, e o foco no botão não se perde
        const notificacoes = await page.evaluate(() => {
            state.turno.alertasVistos = {};
            state.turno.pausaInteligenteDisparada = true;
            document.getElementById('toast-container').replaceChildren();
            state.rooms.reanima.current = state.rooms.reanima.max;
            atualizarUI();
            const botao = document.querySelector('#ops-alertas li[data-id="sector:reanima"] button');
            botao.focus();
            for (let i = 0; i < 6; i++) {
                state.rooms.reanima.current = state.rooms.reanima.max;
                state.turno.espera.reanima = { minutos: 400 + i * 90, saidas: 2 };
                atualizarUI();
                notificarAlertasNovos(alertasOperacionais());
            }
            return { n: document.querySelectorAll('.toast').length, foco: document.activeElement === botao };
        });
        assert.deepEqual(notificacoes, { n: 1, foco: true }, `${nome}: notificações repetidas ou foco perdido.`);
        await premir('.toast button');
        assert.equal(await page.evaluate(() => zonaSelecionada), 'reanima', `${nome}: o botão da notificação não abriu a sala.`);

        // Barra Gargalo abre a sala que limita a urgência
        await acalmar(page);
        await page.evaluate(() => {
            state.rooms.laranja.current = state.rooms.laranja.max;
            atualizarUI();
            window.scrollTo(0, 0);
        });
        await premir('#gargalo-bar');
        assert.equal(await page.evaluate(() => zonaSelecionada), 'laranja', `${nome}: o Gargalo não abriu a sala certa.`);

        // Entre turnos, a falta de equipa leva à escala ou à contratação
        await acalmar(page);
        await page.evaluate(() => {
            pararTemporizador();
            state.shiftRunning = false;
            state.staff
                .filter((p) => p.assignedSector === 'laranja')
                .forEach((p) => {
                    p.assignedSector = null;
                });
            state.staff = state.staff.filter((p) => p.role !== 'tecnico');
            atualizarUI();
        });
        assert.equal(
            await page.locator('#ops-alertas li[data-id^="sector:"]').count(),
            0,
            `${nome}: entre turnos devia haver um só alerta.`,
        );
        await captura(movel ? '10-alerta-escala-mobile' : '10-alerta-escala', page);
        await premir(`${alerta('escala')} button:has-text("escala")`);
        verificar(await page.locator('#tab-lideranca').isVisible(), `${nome}: não abriu a escala.`);
        await page.evaluate(() => switchTab('simulacao'));
        await premir(`${alerta('escala')} button:has-text("Contratar")`);
        verificar(await page.locator('#tab-mercado').isVisible(), `${nome}: não abriu a contratação.`);
        await page.context().close();
    }
};
