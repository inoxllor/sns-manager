// Fase 1: a planta mostra sempre as nove áreas, uma vez cada, e acompanha o estado do jogo.
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');

const AREAS = ['entrada', 'triagem', 'reanima', 'laranja', 'amarelo', 'verde', 'mcdt', 'altas', 'pessoal'];
const ECRAS = {
    desktop: { viewport: { width: 1440, height: 900 } },
    mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};

const lerPlanta = (page) =>
    page.evaluate(() => {
        const mapa = document.getElementById('ed-map').getBoundingClientRect();
        return {
            salas: [...document.querySelectorAll('#ed-map .ed-room')].map((el) => el.id.replace('edroom-', '')),
            dentro: [...document.querySelectorAll('#ed-map .ed-room')].every((el) => {
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0 && r.left >= mapa.left - 1 && r.right <= mapa.right + 1 && r.bottom <= mapa.bottom + 1;
            }),
            contagens: Object.fromEntries(SALAS.map((id) => [id, document.getElementById(`edcount-${id}`)?.textContent.split(' ')[0]])),
            esperado: Object.fromEntries(SALAS.map((id) => [id, `${state.rooms[id].current}/${state.rooms[id].max}`])),
            profissionais: document.querySelectorAll('#ed-map .ed-staff').length,
            deServico: state.staff.filter((s) => deServico(s)).length,
            doentes: document.querySelectorAll('#ed-map .ed-patient').length,
            atores: mapPatients.length,
        };
    });

async function confirmarPlanta(page, momento) {
    const p = await lerPlanta(page);
    assert.deepEqual(p.salas, AREAS, `${momento}: a planta deve ter as nove áreas, sem faltas nem repetições.`);
    verificar(p.dentro, `${momento}: há salas sem dimensão ou fora da planta.`);
    assert.deepEqual(p.contagens, p.esperado, `${momento}: as contagens das salas não correspondem ao estado.`);
    assert.equal(p.profissionais, p.deServico, `${momento}: os profissionais no mapa não correspondem à equipa de serviço.`);
    assert.equal(p.doentes, p.atores, `${momento}: há marcadores de doentes órfãos no mapa.`);
    return p;
}

const avancar = (page, passos) =>
    page.evaluate((n) => {
        for (let i = 0; i < n && state.shiftRunning; i++) {
            if (state.pausado) retomarSimulacao();
            tickSimulacao();
        }
    }, passos);

module.exports = async function percursoMapa(ctx) {
    for (const [ecra, contexto] of Object.entries(ECRAS)) {
        const page = await abrirPagina({ ...ctx, contexto, nome: `mapa ${ecra}` });
        await novoJogo(page);
        // No telemóvel a planta está na vista Mapa da Urgência
        const abrirMapa = () => page.evaluate(() => switchTab('tactical'));
        await abrirMapa();
        await confirmarPlanta(page, `${ecra}, novo jogo`);

        // Turno em curso, com o temporizador parado para comparar sempre o mesmo instante
        await page.evaluate(() => {
            alterarVelocidade(100000);
            iniciarTurno();
        });
        await avancar(page, 10);
        await page.evaluate(() => pausarSimulacao());
        const antes = await confirmarPlanta(page, `${ecra}, turno em curso`);
        verificar(antes.doentes > 0, `${ecra}: o mapa não mostra doentes a meio do turno.`);

        for (const destino of ['ranking', 'simulacao', 'tactical', 'alocacao']) {
            await page.evaluate((id) => switchTab(id), destino);
            if (destino !== 'ranking') {
                if (ecra === 'mobile') await abrirMapa();
                verificar(await page.locator('#ed-map').isVisible(), `${ecra}: abrir "${destino}" deixou a planta escondida.`);
                await confirmarPlanta(page, `${ecra}, depois de abrir ${destino}`);
            }
        }
        await page.locator('#gargalo-bar').click();
        verificar(await page.locator('#ed-map').isVisible(), `${ecra}: a barra Gargalo não abriu a planta.`);

        for (const tema of await page.evaluate(() => TEMAS)) {
            await page.evaluate((t) => mudarTema(t), tema);
            await confirmarPlanta(page, `${ecra}, tema ${tema}`);
        }

        // Gravar a meio do turno, recarregar a página e carregar
        await page.evaluate(() => salvarJogo());
        const minutos = await page.evaluate(() => state.shiftMinutes);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('#btn-load-game').click();
        await abrirMapa();
        await page.evaluate(() => pausarSimulacao());
        assert.equal(await page.evaluate(() => state.shiftMinutes), minutos, `${ecra}: o turno gravado perdeu o relógio.`);
        await confirmarPlanta(page, `${ecra}, jogo carregado depois de recarregar`);

        // Carregar outra vez por cima do jogo aberto não pode duplicar salas nem marcadores
        await page.evaluate(() => {
            carregarJogoSalvo();
            carregarJogoSalvo();
            pausarSimulacao();
        });
        await confirmarPlanta(page, `${ecra}, carregado duas vezes seguidas`);

        // Gravação antiga: sem os campos acrescentados depois da primeira versão
        await page.evaluate(() => {
            const s = JSON.parse(localStorage.getItem('sns_manager_save'));
            for (const campo of [
                'mcdt',
                'internamento',
                'gabinete',
                'modificadores',
                'liga',
                'tutela',
                'imprensa',
                'progressao',
                'internato',
            ])
                delete s[campo];
            s.shiftRunning = false;
            s.theme = 'theme-comando';
            localStorage.setItem('sns_manager_save', JSON.stringify(s));
        });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('#btn-load-game').click();
        await abrirMapa();
        await confirmarPlanta(page, `${ecra}, gravação antiga`);

        // Uma gravação estragada avisa e não toca no jogo aberto
        const estragada = await page.evaluate(() => {
            const turno = state.turnCount;
            localStorage.setItem('sns_manager_save', '{"staff":');
            carregarJogoSalvo();
            return { igual: state.turnCount === turno, aviso: document.getElementById('toast-container').textContent };
        });
        verificar(estragada.igual && /danificada/.test(estragada.aviso), `${ecra}: a gravação estragada não foi tratada.`);
        await confirmarPlanta(page, `${ecra}, depois de uma gravação estragada`);

        // A planta apagada por fora volta a ser construída na atualização seguinte
        await page.evaluate(() => {
            document.getElementById('ed-map').innerHTML = '';
            atualizarUI();
        });
        await confirmarPlanta(page, `${ecra}, planta apagada e reconstruída`);
        await page.context().close();
    }
};
