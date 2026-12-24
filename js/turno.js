// --- CONTROLO DO TURNO NO BROWSER (temporizador, botões, mensagens) ---
// A lógica de cada passo está em js/simulacao.js.
function iniciarTurno() {
    if (state.shiftRunning) return;
    if (state.tutela?.despedido) {
        // Carreira (js/carreira.js): com propostas, escolhe-se o hospital novo no Gabinete; sem propostas, novo jogo
        if (state.carreira?.propostas.length) {
            mostrarToast('🚫 Foste despedido pela tutela. Aceita uma proposta de outro hospital no Gabinete.');
            switchTab('gabinete');
        } else {
            mostrarToast('🚫 Foste despedido pela tutela. Começa um novo jogo noutro hospital.');
            abrirMenuInicial();
        }
        return;
    }
    prepararTurno();
    atualizarDisponibilidadeGestao();
    const tabAtiva = document.querySelector('.tab-content.active')?.id.replace('tab-', '');
    if (tabBloqueadaDuranteTurno(tabAtiva)) switchTab('simulacao');
    document.getElementById('btn-start').disabled = true;
    logConsole('▶️ Turno de 12 horas iniciado. Entrada de urgências ativa.', 'success');
    if (!state.pausado) state.timerId = setInterval(tickSimulacao, state.speed);
    if (state.autoAbrirFluxo) switchTab('simulacao');
    sincronizarBotoesTurno();
}

// Play inicia um turno novo ou retoma o turno actual, sem criar temporizadores duplicados.
function iniciarOuRetomarTurno() {
    if (!state.shiftRunning) {
        iniciarTurno();
        return;
    }
    if (!state.pausado) return;
    retomarSimulacao();
    pausaManual = false;
    logConsole('▶️ Turno retomado.', 'success');
    sincronizarBotoesTurno();
}

// Mantém os controlos do cabeçalho coerentes com o estado real da simulação.
function sincronizarBotoesTurno() {
    const play = document.getElementById('btn-play');
    const pausa = document.getElementById('btn-pausa');
    if (play) {
        play.disabled = !!state.shiftRunning && !state.pausado;
        play.setAttribute('aria-label', state.shiftRunning ? 'Retomar turno' : 'Iniciar turno');
        play.title = state.shiftRunning ? 'Retomar turno' : 'Iniciar turno';
    }
    if (pausa) {
        pausa.disabled = !state.shiftRunning;
        pausa.classList.toggle('active', !!state.shiftRunning && !!state.pausado);
        pausa.setAttribute('aria-pressed', String(!!state.shiftRunning && !!state.pausado));
    }
}

function tickSimulacao() {
    passoSimulacao();
    const diagnostico = !state.turno.pausaInteligenteDisparada ? diagnosticoPausaInteligente() : null;
    if (diagnostico && !state.pausado) {
        state.turno.pausaInteligenteDisparada = true;
        pausarSimulacao();
        const botaoPausa = document.getElementById('btn-pausa');
        if (botaoPausa) {
            botaoPausa.classList.add('active');
            botaoPausa.setAttribute('aria-pressed', 'true');
        }
        switchTab('simulacao');
        selecionarZona(diagnostico.zona);
        logConsole(`⏸️ Pausa inteligente: ${diagnostico.motivo} ${diagnostico.acao}`, 'warn');
        mostrarToast(`⏸️ ${diagnostico.motivo} ${diagnostico.acao}`);
        sincronizarBotoesTurno();
    }
    atualizarUI();

    if (state.shiftMinutes >= state.shiftDuration) {
        if (!criticosPorEstabilizar()) {
            concluirTurno();
        } else if (!state.avisouProrrogacao) {
            state.avisouProrrogacao = true;
            logConsole('⏳ Tempo esgotado — turno em PRORROGAÇÃO até estabilizar Reanimação e Laranja. Sem novas admissões.', 'warn');
            mostrarToast('⏳ Prorrogação: a estabilizar doentes críticos antes de fechar.');
        }
    }
}

function alterarVelocidade(val) {
    state.speed = parseInt(val);
    document.querySelectorAll('.speed-btn[data-speed]').forEach((b) => {
        b.classList.toggle('active', b.dataset.speed === String(state.speed));
    });
    if (state.pausado) return; // a velocidade nova aplica-se ao retomar
    if (state.shiftRunning) {
        clearInterval(state.timerId);
        state.timerId = setInterval(tickSimulacao, state.speed);
    }
}

function concluirTurno() {
    clearInterval(state.timerId);
    const r = fecharTurno();

    // --- RELATÓRIO FINANCEIRO NA CONSOLA ---
    logConsole(`🏁 Turno ${state.turnCount} concluído. ${state.turno.altas} altas · ${state.turno.internados} internamentos.`, 'warn');
    logConsole(
        `   💶 Receita SNS: €${r.receitaTotal.toLocaleString()} (base €${r.receitaBase.toLocaleString()} + altas €${r.receitaAltas.toLocaleString()} + intern. €${r.receitaInt.toLocaleString()} + reputação €${r.bonusRep.toLocaleString()})`,
        'success',
    );
    logConsole(
        `   💸 Custos: €${r.custosTotal.toLocaleString()} (salários €${r.totalSalarios.toLocaleString()} + funcionamento €${r.custoFuncionamento.toLocaleString()}${r.penalRep ? ' + penal. reputação €' + r.penalRep.toLocaleString() : ''}${r.multas ? ' + multas €' + r.multas.toLocaleString() : ''}${r.custoEventos ? ` + eventos adversos €${r.custoEventos.toLocaleString()}` : ''}${r.custoEsperaCama ? ` + espera por cama €${r.custoEsperaCama.toLocaleString()}` : ''})`,
        'alert',
    );
    logConsole(
        `   ${r.saldoTurno >= 0 ? '📈' : '📉'} Saldo do turno: €${r.saldoTurno.toLocaleString()} · Tesouraria: €${state.budget.toLocaleString()}`,
        r.saldoTurno >= 0 ? 'success' : 'alert',
    );

    const fmt = (t) => (t === null ? '—' : `${t} min`);
    logConsole(
        `   ⏱️ Tempos médios: entrada ${fmt(r.tempos.triagem)} · 🔴 ${fmt(r.tempos.reanima)} · 🟠 ${fmt(r.tempos.laranja)} · 🟡 ${fmt(r.tempos.amarelo)} · 🟢 ${fmt(r.tempos.verde)}`,
        '',
    );
    if (r.eventosAdversos) logConsole(`   ⚠️ ${r.eventosAdversos} evento(s) adverso(s) · custo €${r.custoEventos.toLocaleString()}`, 'warn');
    logConsole('   😴 A equipa descansou entre turnos.', 'success');
    logConsole(
        `   🗓️ Escala: ${r.deServico} de serviço${r.horasExtra ? ` · horas extra €${r.horasExtra.toLocaleString()}` : ''}${r.custoTarefeiros ? ` · tarefeiros €${r.custoTarefeiros.toLocaleString()}` : ''} · funcionamento €${r.custoFuncionamento.toLocaleString()}${r.baixasNovas ? ` · ${r.baixasNovas} baixa(s) nova(s)` : ''}`,
        r.baixasNovas ? 'warn' : '',
    );
    if (r.liga) {
        logConsole(
            `   🏆 Liga SNS: ${r.liga.pontos >= 0 ? '+' : ''}${r.liga.pontos} pts${r.liga.eficaz ? ' (turno eficaz)' : ''} · ${r.liga.posicao}º lugar`,
            '',
        );
        const m = r.liga.fimDeMes;
        if (m) {
            const pct = Math.round(Math.abs(m.receita - 1) * 100);
            const efeito =
                m.receita > 1
                    ? `financiamento +${pct}% no próximo mês`
                    : m.receita < 1
                      ? `financiamento −${pct}% no próximo mês`
                      : 'sem prémio nem corte';
            logConsole(
                `   🏁 Fim do mês ${m.mes} na Liga: ${m.posicao}º de ${m.total} · ${efeito}. A tabela recomeça.`,
                m.receita < 1 ? 'alert' : 'success',
            );
            mostrarToast(`🏆 Liga SNS: terminaste o mês em ${m.posicao}º`);
        }
    }
    if (r.assuntosExpirados) logConsole(`   ⌛ ${r.assuntosExpirados} assunto(s) do gabinete passaram o prazo.`, 'warn');
    if (r.assuntosNovos) logConsole(`   📨 ${r.assuntosNovos} assunto(s) novo(s) no Gabinete.`, 'warn');
    if (salvarJogo(true)) logConsole('   💾 Jogo gravado automaticamente.', '');

    mostrarToast(`🏁 Turno finalizado · Saldo ${r.saldoTurno >= 0 ? '+' : ''}€${r.saldoTurno.toLocaleString()}`);
    document.getElementById('btn-start').disabled = false;
    sincronizarBotoesTurno();
    atualizarUI();
    mostrarRelatorioTurno(r);
}

// --- PAUSA (botão do cabeçalho e janela de ajuda) ---
let pausaManual = false;

function pausarSimulacao() {
    if (state.pausado) return;
    state.pausado = true;
    state.pausaInicio = performance.now();
    if (state.shiftRunning && state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
    }
    sincronizarBotoesTurno();
}

function retomarSimulacao() {
    if (!state.pausado) return;
    // Compensa o tempo em pausa para os atores do mapa não "saltarem" ao retomar
    const delta = performance.now() - (state.pausaInicio || performance.now());
    mapPatients.forEach((a) => {
        a.t0 += delta;
        if (a.pendenteDesde) a.pendenteDesde += delta;
    });
    mapStaff.forEach((a) => {
        a.t0 += delta;
    });
    state.pausado = false;
    if (state.shiftRunning && !state.timerId) state.timerId = setInterval(tickSimulacao, state.speed);
    sincronizarBotoesTurno();
}

function alternarPausa() {
    pausaManual = !state.pausado;
    if (pausaManual) pausarSimulacao();
    else retomarSimulacao();
    const btn = document.getElementById('btn-pausa');
    btn.classList.toggle('active', pausaManual);
    btn.setAttribute('aria-pressed', String(pausaManual));
    sincronizarBotoesTurno();
}
