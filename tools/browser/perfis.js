// Fase 7: doze perfis simulados. Cada um é um guião automático com verificações objetivas:
// NÃO são pessoas nem substituem testes com jogadores reais (ver docs/validacao-experiencia.md).
const assert = require('node:assert/strict');
const { abrirPagina, novoJogo, verificar } = require('./comum.js');
const { textosSemContraste, controlosInacessiveis, focoAtual } = require('./acessibilidade.js');

const PC = { viewport: { width: 1440, height: 900 } };
const TELEMOVEL = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const TELEMOVEL_PEQUENO = { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true };
const TABLET = { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true };
const TABLET_DEITADO = { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true };
const AREAS = ['simulacao', 'gabinete', 'mercado', 'ranking'];

const semear = (page, n) => page.evaluate((s) => definirSemente(s), n);
// Joga turnos inteiros no motor e abre o relatório do último, como no fim de um turno real
const jogar = (page, n) =>
    page.evaluate((turnos) => {
        fecharRelatorio();
        for (let i = 0; i < turnos; i++) mostrarRelatorioTurno(simularTurnoCompleto());
        atualizarUI();
    }, n);
// Avança o turno em curso sem esperar pelo relógio
const avancar = (page, passos) =>
    page.evaluate((n) => {
        pausarSimulacao();
        for (let i = 0; i < n; i++) passoSimulacao();
        atualizarUI();
    }, passos);
const acabarTurno = (page) =>
    page.evaluate(() => {
        while (state.shiftMinutes < state.shiftDuration || criticosPorEstabilizar()) passoSimulacao();
        concluirTurno();
    });
const irPara = (page, id) => page.locator(`.nav-list[aria-label="Áreas principais"] .tab-btn[onclick="switchTab('${id}')"]`).click();
const semTransbordo = async (page, onde) => {
    const px = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    verificar(px <= 1, `${onde}: a página é ${px}px mais larga do que o ecrã.`);
};
const semLixo = async (page, onde) => {
    const texto = await page.evaluate(() => document.body.innerText);
    verificar(!/undefined|NaN|\[object/.test(texto), `${onde}: há valores por preencher no ecrã.`);
};

// Cada perfil: contextos em que corre e guião(page, nomeDoEcra)
const PERFIS = {
    // Nunca jogou: só usa o que está à vista
    principiante: [
        [PC, TELEMOVEL],
        async (page) => {
            await page.getByRole('button', { name: 'Começar novo jogo' }).click();
            verificar(await page.locator('#primeiros-passos').isVisible(), 'faltam os primeiros passos.');
            verificar(
                await page.locator('#btn-turno').evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight),
                'o botão de iniciar não está à vista sem deslizar.',
            );
            await page.locator('#btn-turno').click();
            verificar(await page.evaluate(() => state.shiftRunning), 'o turno não começou com um só toque.');
            await avancar(page, 6);
            await acabarTurno(page);
            verificar(await page.locator('.rel-veredicto').isVisible(), 'o relatório não diz como correu o turno.');
            await page.getByRole('button', { name: 'Continuar' }).click();
            verificar(await page.locator('#btn-turno').isEnabled(), 'não é claro como continuar depois do relatório.');
        },
    ],
    // Conhece os atalhos e quer velocidade
    experiente: [
        [PC, TELEMOVEL],
        async (page) => {
            await novoJogo(page);
            await page.evaluate(() => document.activeElement.blur());
            for (const [i, id] of AREAS.entries()) {
                await page.keyboard.press(String(i + 1));
                verificar(await page.locator(`#tab-${id}`).isVisible(), `o atalho ${i + 1} não abriu ${id}.`);
            }
            await page.keyboard.press('1');
            await page.keyboard.press(' ');
            verificar(await page.evaluate(() => state.shiftRunning && !state.pausado), 'a barra de espaço não iniciou.');
            await page.getByRole('button', { name: '4×' }).click();
            verificar(
                await page.getByRole('button', { name: '4×' }).evaluate((b) => b.classList.contains('active')),
                'a velocidade 4× não ficou ativa.',
            );
            await page.evaluate(() => document.activeElement.blur());
            await page.keyboard.press(' ');
            verificar(await page.evaluate(() => state.pausado), 'a barra de espaço não pausou.');
            await acabarTurno(page);
            await page.locator('#chk-relatorio-auto').uncheck();
            await page.keyboard.press('Escape');
            await jogar(page, 1);
            verificar(!(await page.locator('#relatorio-overlay').isVisible()), 'o relatório abriu apesar de desligado.');
        },
    ],
    // Joga pouco e não gere nada: não pode ficar preso
    casual: [
        [PC, TELEMOVEL],
        async (page) => {
            await novoJogo(page);
            await semear(page, 11);
            for (let i = 0; i < 6; i++) {
                await page.locator('#btn-turno').click();
                await avancar(page, 1);
                await acabarTurno(page);
                await page.locator('#relatorio-overlay .btn-success').click();
            }
            assert.equal(await page.evaluate(() => state.turnCount), 6);
            await page.reload();
            await page.locator('#btn-load-game').click();
            assert.equal(await page.evaluate(() => state.turnCount), 6, 'a gravação automática perdeu o progresso.');
        },
    ],
    // Várias épocas, com decisões e gravação a meio
    estratega: [
        [PC, TELEMOVEL],
        async (page) => {
            await novoJogo(page);
            await semear(page, 21);
            await jogar(page, 5);
            await page.evaluate(() => fecharRelatorio());
            await irPara(page, 'gabinete');
            await page.locator('#gabinete-desafios .objetivo-opcao').first().click();
            verificar(await page.evaluate(() => state.desafios.escolha !== null), 'a escolha do objetivo não ficou guardada.');
            const decidir = page.locator('#gabinete-caixa button').first();
            if (await decidir.count()) await decidir.click();
            await page.evaluate(() => {
                salvarJogo(true);
                state.turnCount = 0;
                carregarJogoSalvo();
            });
            await jogar(page, 110); // passa o fim da segunda época (112 turnos)
            const fim = await page.evaluate(() => ({ epoca: state.tutela.epoca, historico: state.tutela.historico.length }));
            if (!(await page.evaluate(() => state.tutela.despedido))) {
                await jogar(page, 1);
                assert.ok(fim.epoca >= 2 && fim.historico >= 1, 'as épocas não avançaram.');
            }
            await page.evaluate(() => abrirRelatorio());
            await page.locator('[data-camada="analise"] summary').click();
            verificar(await page.getByText('Tendências').first().isVisible(), 'faltam as tendências.');
            await semLixo(page, 'várias épocas');
        },
    ],
    // Cenário de crise: os alertas têm de levar à ação
    emergencias: [
        [PC, TELEMOVEL],
        async (page) => {
            await page.locator('#select-modo').selectOption('acidente');
            await page.getByRole('button', { name: 'Começar novo jogo' }).click();
            await page.locator('#btn-turno').click();
            await avancar(page, 14);
            await page.evaluate(() => {
                state.rooms.reanima.current = state.rooms.reanima.max;
                atualizarUI();
            });
            const alerta = page.locator('#ops-alertas li[data-id="sector:reanima"]');
            verificar(await alerta.isVisible(), 'a Reanimação cheia não aparece nos alertas.');
            await alerta.locator('button').first().click();
            verificar(await page.locator('#ed-painel').isVisible(), 'o alerta não abriu a sala.');
            await acabarTurno(page);
            verificar(await page.locator('.rel-cartao-gargalo').isVisible(), 'o relatório da crise não aponta o gargalo.');
        },
    ],
    // Fichas, escala e contratação
    gestorEquipas: [
        [PC, TELEMOVEL],
        async (page) => {
            await novoJogo(page);
            await jogar(page, 1);
            await page.evaluate(() => {
                fecharRelatorio();
                switchTab('gabinete');
            });
            await page.getByRole('button', { name: 'Liderança e escalas' }).click();
            await page.getByRole('button', { name: 'Gerar escala completa' }).click();
            verificar((await page.locator('#escala-tabela tr').count()) > 0, 'a escala está vazia.');
            await page.evaluate(() => abrirFicha(state.staff[0].id));
            verificar(await page.locator('#ficha-overlay').isVisible(), 'a ficha não abriu.');
            await page.keyboard.press('Escape');
            await page.evaluate(() => switchTab('mercado'));
            const antes = await page.evaluate(() => state.staff.length + state.market.length);
            await page
                .getByRole('button', { name: /Propor contrato/ })
                .first()
                .click();
            const depois = await page.evaluate(() => state.staff.length + state.market.length);
            verificar(Math.abs(depois - antes) <= 1, 'a proposta duplicou profissionais.');
            await semLixo(page, 'gestão de equipas');
        },
    ],
    // As contas têm de bater certo no relatório e na tesouraria
    financas: [
        [PC, TELEMOVEL],
        async (page) => {
            await novoJogo(page);
            await semear(page, 5);
            const inicio = await page.evaluate(() => state.budget);
            await jogar(page, 3);
            await page.locator('[data-camada="gestao"] summary').click();
            const contas = await page.evaluate(() => {
                const valor = (t) => Number(t.replace(/[^\d−-]/g, '').replace('−', '-'));
                return [...document.querySelectorAll('[data-camada="gestao"] .rel-grelha table')].map((t) => {
                    const v = [...t.querySelectorAll('td.rel-num')].map((c) => valor(c.textContent));
                    return { soma: v.slice(0, -1).reduce((a, b) => a + b, 0), total: v.at(-1) };
                });
            });
            for (const c of contas) verificar(Math.abs(c.soma - c.total) <= 3, `as parcelas somam ${c.soma} e o total diz ${c.total}.`);
            const saldos = await page.evaluate(() => state.historico.reduce((t, r) => t + r.saldo, 0));
            assert.equal(await page.evaluate(() => state.budget), inicio + saldos, 'a tesouraria não bate com os saldos.');
            await page.evaluate(() => {
                fecharRelatorio();
                switchTab('mercado');
            });
            await page.locator('#equip-shop button').first().click();
            verificar((await page.evaluate(() => state.budget)) < inicio + saldos, 'a compra não saiu da tesouraria.');
            assert.equal(await page.evaluate(() => state.equipment.length), 1);
        },
    ],
    // Sem distinguir cores: cada estado tem de se ler em texto ou símbolo
    daltonismo: [
        [PC, TELEMOVEL],
        async (page) => {
            const cdp = await page.context().newCDPSession(page);
            await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' });
            await novoJogo(page);
            await page.locator('#btn-turno').click();
            await avancar(page, 20);
            const salas = await page.locator('.ed-room .ed-room-label').allInnerTexts();
            assert.equal(salas.length, 9);
            verificar(
                salas.every((s) => /\p{L}{3}/u.test(s)),
                'há salas só identificadas pela cor.',
            );
            // Um alerta de cada gravidade, provocado: num turno calmo a lista pode estar vazia
            await page.evaluate(() => {
                state.upgrades.pharmaStock = 30;
                state.rooms.verde.current = state.rooms.verde.max;
                state.rooms.reanima.current = state.rooms.reanima.max;
                atualizarUI();
            });
            const niveis = await page.locator('#ops-alertas .alerta-nivel').allInnerTexts();
            verificar(
                niveis.length >= 3 && niveis.every((n) => /Aviso|Grave|Crítico/i.test(n)),
                'a gravidade dos alertas só se vê pela cor.',
            );
            await acabarTurno(page);
            const metas = await page.locator('.rel-metas small').allInnerTexts();
            verificar(
                metas.every((m) => /cumprida|falhada/.test(m)),
                'as metas só se distinguem pela cor.',
            );
        },
    ],
    // Texto a 140% e alto contraste, em todos os temas
    baixaVisao: [
        [PC, TELEMOVEL],
        async (page) => {
            await page.addStyleTag({ content: '* { transition: none !important; animation: none !important; }' });
            await novoJogo(page);
            await jogar(page, 3);
            await page.evaluate(() => {
                fecharRelatorio();
                definirTamanhoLetra(140);
            });
            for (const area of [...AREAS, 'lideranca']) {
                await page.evaluate((id) => switchTab(id), area);
                await semTransbordo(page, `texto a 140% em ${area}`);
            }
            const temas = await page.locator('#theme-selector-ingame option').evaluateAll((o) => o.map((x) => x.value));
            for (const tema of temas) {
                await page.evaluate((t) => mudarTema(t), tema);
                for (const area of [...AREAS, 'lideranca']) {
                    await page.evaluate((id) => switchTab(id), area);
                    assert.deepEqual(await page.evaluate(textosSemContraste), [], `contraste baixo em ${tema}, ${area}`);
                }
            }
        },
    ],
    // Sem rato: tudo se alcança, vê-se onde se está e as janelas não deixam fugir o foco
    soTeclado: [
        [PC, TABLET_DEITADO],
        async (page) => {
            assert.deepEqual(await page.evaluate(controlosInacessiveis), [], 'menu inicial');
            await page.locator('.avatar-option[tabindex="0"]').focus();
            await page.keyboard.press('ArrowRight');
            assert.equal(await page.evaluate(() => state.selectedAvatar), 1, 'as setas não mudam o avatar.');
            await page.getByRole('button', { name: 'Começar novo jogo' }).focus();
            await page.keyboard.press('Enter');
            await jogar(page, 2);
            // Relatório: o Tab dá a volta dentro da janela e o Escape devolve o foco à página
            for (let i = 0; i < 12; i++) {
                await page.keyboard.press('Tab');
                assert.equal((await page.evaluate(focoAtual))?.janela, 'relatorio-overlay', 'o foco saiu do relatório.');
            }
            await page.keyboard.press('Escape');
            verificar(!(await page.locator('#relatorio-overlay').isVisible()), 'o Escape não fechou o relatório.');
            verificar((await page.evaluate(focoAtual)) !== null, 'o foco perdeu-se ao fechar o relatório.');
            for (const [abrir, id] of [
                ['abrirPreferencias()', 'preferences-overlay'],
                ['abrirAjuda()', 'help-overlay'],
                ['abrirFicha(state.staff[0].id)', 'ficha-overlay'],
            ]) {
                await page.evaluate(abrir);
                await page.keyboard.press('Shift+Tab');
                assert.equal((await page.evaluate(focoAtual))?.janela, id, `o foco saiu de ${id}.`);
                await page.keyboard.press('Escape');
                verificar(!(await page.locator(`#${id}`).isVisible()), `o Escape não fechou ${id}.`);
            }
            // Coluna principal mais alta do que a lateral: os objetivos não podem ficar presos por baixo do registo fixo
            const objetivo = await page.evaluate(() => {
                switchTab('simulacao');
                const principal = document.querySelector('.ops-main');
                principal.style.minHeight = '3000px';
                scrollTo(0, 900);
                document.querySelector('#objetivo-turno button').focus();
                return new Promise((ok) => {
                    requestAnimationFrame(() => {
                        const r = document.activeElement.getBoundingClientRect();
                        const fundo = document.querySelector('.turno-registo-sticky').getBoundingClientRect().bottom;
                        principal.style.minHeight = '';
                        ok({ topo: r.top, fundo });
                    });
                });
            });
            verificar(objetivo.topo >= objetivo.fundo, `objetivo do turno por baixo do registo: ${JSON.stringify(objetivo)}`);
            for (const area of AREAS) {
                await page.evaluate((id) => {
                    switchTab(id);
                    document.activeElement.blur();
                    scrollTo(0, 0);
                }, area);
                assert.deepEqual(await page.evaluate(controlosInacessiveis), [], area);
                for (let i = 0; i < 45; i++) {
                    await page.keyboard.press('Tab');
                    const f = await page.evaluate(focoAtual);
                    if (!f) break;
                    verificar(f.indicador, `${area}: não se vê o foco em "${f.id}".`);
                    verificar(!f.tapado, `${area}: "${f.id}" fica tapado quando recebe o foco.`);
                }
            }
        },
    ],
    // 320 px, só com toques: turno completo e gestão
    telemovelPequeno: [[TELEMOVEL_PEQUENO], (page) => jornadaCompleta(page)],
    tablet: [[TABLET, TABLET_DEITADO], (page) => jornadaCompleta(page)],
};

// Da abertura à gravação, com o que um turno tem: triagem, salas, exames, altas, gargalo, pausa, relatório e gestão
async function jornadaCompleta(page) {
    await page.getByRole('button', { name: 'Começar novo jogo' }).tap();
    await page.locator('#btn-turno').tap();
    await avancar(page, 16);
    const turno = await page.evaluate(() => ({
        chegadas: state.turno.chegadas,
        altas: state.turno.altas,
        triados: state.turno.espera.triagem.saidas,
    }));
    verificar(turno.chegadas > 0 && turno.altas > 0 && turno.triados > 0, `o turno não tem movimento: ${JSON.stringify(turno)}`);
    await page.locator('#gargalo-bar').tap();
    verificar(await page.locator('#ed-painel').isVisible(), 'a barra Gargalo não abriu a sala.');
    await page.evaluate(() => fecharPainelMapa());
    await page.locator('#btn-turno').tap(); // retoma
    verificar(await page.evaluate(() => state.shiftRunning && !state.pausado), 'o turno não retomou.');
    await page.locator('#btn-turno').tap(); // pausa
    verificar(await page.evaluate(() => state.pausado), 'o turno não parou.');
    await acabarTurno(page);
    for (const id of ['clinica', 'gestao', 'analise']) await page.locator(`[data-camada="${id}"] summary`).tap();
    await semLixo(page, 'relatório');
    await page.locator('#relatorio-overlay .btn-success').tap();
    for (const area of [...AREAS.slice(1), 'simulacao']) {
        const botao = page.locator(`.tab-btn[onclick="switchTab('${area}')"]:visible`).first();
        await botao.tap();
        verificar(await page.locator(`#tab-${area}`).isVisible(), `não abriu ${area}.`);
        await semTransbordo(page, area);
    }
    const antes = await page.evaluate(() => {
        salvarJogo(true);
        return [state.turnCount, state.budget];
    });
    await page.reload();
    await page.locator('#btn-load-game').tap();
    assert.deepEqual(await page.evaluate(() => [state.turnCount, state.budget]), antes);
    assert.equal(await page.locator('#ed-map .ed-room').count(), 9);
}

module.exports = async ({ browser, url, erros }) => {
    const fila = Object.entries(PERFIS).flatMap(([nome, [ecras, guiao]]) =>
        ecras.map((contexto) => ({ nome: `${nome} (${contexto.viewport.width}×${contexto.viewport.height})`, contexto, guiao })),
    );
    const falhas = [];
    const correr = async () => {
        while (fila.length) {
            const { nome, contexto, guiao } = fila.shift();
            const page = await abrirPagina({ browser, url, erros, contexto, nome });
            try {
                await guiao(page);
            } catch (e) {
                falhas.push(`Perfil ${nome}: ${e.message}`);
            }
            await page.context().close();
        }
    };
    await Promise.all([correr(), correr(), correr()]);
    assert.deepEqual(falhas, []);
};
module.exports.PERFIS = Object.keys(PERFIS);
