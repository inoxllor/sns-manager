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
    state.pausado = false;
    motivoPausa = null;
    atualizarDisponibilidadeGestao();
    const tabAtiva = document.querySelector('.tab-content.active')?.id.replace('tab-', '');
    if (tabBloqueadaDuranteTurno(tabAtiva)) switchTab('simulacao');
    tocarSom('inicio'); // js/som.js
    logConsole('▶️ Turno de 12 horas iniciado. Entrada de urgências ativa.', 'success');
    arrancarTemporizador();
    if (state.autoAbrirFluxo) switchTab('tactical');
}

// --- TEMPORIZADOR: só estas duas funções o criam ou param, por isso nunca há dois a correr ---
function arrancarTemporizador() {
    clearInterval(state.timerId);
    state.timerId = state.shiftRunning && !state.pausado ? setInterval(tickSimulacao, state.speed) : null;
    sincronizarControlosTurno();
}

function pararTemporizador() {
    clearInterval(state.timerId);
    state.timerId = null;
    sincronizarControlosTurno();
}

// --- CONTROLO PRINCIPAL (um só botão no cabeçalho e a barra de espaço) ---
const CONTROLO_TURNO = {
    parado: { icone: '▶', acao: 'Iniciar turno', estado: 'Turno parado' },
    curso: { icone: '❚❚', acao: 'Pausar', estado: 'Turno em curso' },
    prorrogacao: { icone: '❚❚', acao: 'Pausar', estado: 'Em prorrogação' },
    pausa: { icone: '▶', acao: 'Retomar', estado: 'Em pausa' },
};

function acionarControloTurno() {
    if (!state.shiftRunning) iniciarTurno();
    else alternarPausa();
}

// Deixa o botão principal, o indicador de estado e a velocidade iguais ao estado real da simulação.
function sincronizarControlosTurno() {
    const fase = faseDoTurno();
    const c = CONTROLO_TURNO[fase];
    const botao = document.getElementById('btn-turno');
    if (botao && botao.dataset.fase !== fase) {
        botao.dataset.fase = fase;
        setTxt('btn-turno-icone', c.icone);
        setTxt('btn-turno-texto', c.acao);
    }
    const estado = document.getElementById('turno-estado');
    if (estado) {
        const texto = fase === 'pausa' && motivoPausa === 'alerta' ? 'Pausa automática' : c.estado;
        estado.dataset.fase = fase;
        if (estado.textContent !== texto) estado.textContent = texto; // role="status": só anuncia quando muda
    }
    document.querySelectorAll('.speed-btn[data-speed]').forEach((b) => {
        const ativa = b.dataset.speed === String(state.speed);
        b.classList.toggle('active', ativa);
        b.setAttribute('aria-pressed', String(ativa));
    });
    sincronizarAmbiente(); // js/som.js
}

function tickSimulacao() {
    const externos = state.turno.externos;
    passoSimulacao();
    if (state.turno.externos > externos) tocarAlarme('ambulancia'); // acidente ou surto: js/som.js
    somDoPasso();
    const diagnostico = !state.turno.pausaInteligenteDisparada ? diagnosticoPausaInteligente() : null;
    if (diagnostico && !state.pausado) {
        state.turno.pausaInteligenteDisparada = true;
        pausarSimulacao('alerta');
        switchTab('simulacao');
        selecionarZona(diagnostico.zona);
        logConsole(`⏸️ Pausa inteligente: ${diagnostico.motivo} ${diagnostico.acao}`, 'warn');
        mostrarToast(`⏸️ ${diagnostico.motivo}`); // curto: o que fazer está no registo e no painel que se abriu
    }
    atualizarUI();
    if (state.historias.ativa && !historiaMostrada) abrirHistoria(); // js/historias-ui.js
    notificarAlertasNovos(alertasOperacionais(), diagnostico?.zona);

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
    state.speed = parseInt(val, 10);
    arrancarTemporizador(); // em pausa ou sem turno só muda a velocidade; aplica-se ao retomar
}

function concluirTurno() {
    pararTemporizador();
    const r = fecharTurno();
    tocarSom('fim');

    // --- RELATÓRIO FINANCEIRO NA CONSOLA ---
    logConsole(`🏁 Turno ${state.turnCount} concluído. ${state.turno.altas} altas · ${state.turno.internados} internamentos.`, 'warn');
    logConsole(
        `   💶 Receita SNS: €${r.receitaTotal.toLocaleString('pt-PT')} (base €${r.receitaBase.toLocaleString('pt-PT')} + altas €${r.receitaAltas.toLocaleString('pt-PT')} + intern. €${r.receitaInt.toLocaleString('pt-PT')} + reputação €${r.bonusRep.toLocaleString('pt-PT')})`,
        'success',
    );
    logConsole(
        `   💸 Custos: €${r.custosTotal.toLocaleString('pt-PT')} (salários €${r.totalSalarios.toLocaleString('pt-PT')} + funcionamento €${r.custoFuncionamento.toLocaleString('pt-PT')}${r.penalRep ? ' + penal. reputação €' + r.penalRep.toLocaleString('pt-PT') : ''}${r.multas ? ' + multas €' + r.multas.toLocaleString('pt-PT') : ''}${r.custoEventos ? ` + eventos adversos €${r.custoEventos.toLocaleString('pt-PT')}` : ''}${r.custoEsperaCama ? ` + espera por cama €${r.custoEsperaCama.toLocaleString('pt-PT')}` : ''}${r.equipamento.custo ? ` + equipamento €${r.equipamento.custo.toLocaleString('pt-PT')}` : ''})`,
        'alert',
    );
    logConsole(
        `   ${r.saldoTurno >= 0 ? '📈' : '📉'} Saldo do turno: €${r.saldoTurno.toLocaleString('pt-PT')} · Tesouraria: €${state.budget.toLocaleString('pt-PT')}`,
        r.saldoTurno >= 0 ? 'success' : 'alert',
    );

    const fmt = (t) => (t === null ? '—' : `${t} min`);
    logConsole(
        `   ⏱️ Tempos médios: entrada ${fmt(r.tempos.triagem)} · 🔴 ${fmt(r.tempos.reanima)} · 🟠 ${fmt(r.tempos.laranja)} · 🟡 ${fmt(r.tempos.amarelo)} · 🟢 ${fmt(r.tempos.verde)}`,
        '',
    );
    if (r.eventosAdversos)
        logConsole(`   ⚠️ ${r.eventosAdversos} evento(s) adverso(s) · custo €${r.custoEventos.toLocaleString('pt-PT')}`, 'warn');
    logConsole('   😴 A equipa descansou entre turnos.', 'success');
    logConsole(
        `   🗓️ Escala: ${r.deServico} de serviço${r.horasExtra ? ` · horas extra €${r.horasExtra.toLocaleString('pt-PT')}` : ''}${r.custoTarefeiros ? ` · tarefeiros €${r.custoTarefeiros.toLocaleString('pt-PT')}` : ''} · funcionamento €${r.custoFuncionamento.toLocaleString('pt-PT')}${r.baixasNovas ? ` · ${r.baixasNovas} baixa(s) nova(s)` : ''}`,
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

    mostrarToast(`🏁 Turno finalizado · Saldo ${r.saldoTurno >= 0 ? '+' : ''}€${r.saldoTurno.toLocaleString('pt-PT')}`);
    motivoPausa = null;
    sincronizarControlosTurno();
    mostrarRelatorioTurno(r); // antes do ecrã: o ganho ou a perda do turno só se mostra ao fechar o relatório
    atualizarUI();
}

// --- PAUSA ---
// Quem pediu a pausa: 'manual' (jogador), 'alerta' (pausa inteligente) ou 'janela' (ajuda, menu...).
let motivoPausa = null;

function pausarSimulacao(motivo = 'manual') {
    if (!state.shiftRunning || state.pausado) return;
    state.pausado = true;
    state.pausaInicio = performance.now();
    motivoPausa = motivo;
    pararTemporizador();
}

function retomarSimulacao() {
    if (!state.pausado) return;
    // Compensa o tempo em pausa para os atores do mapa não "saltarem" ao retomar
    const delta = Math.max(0, performance.now() - (state.pausaInicio || performance.now()));
    mapPatients.forEach((a) => {
        a.t0 += delta;
        if (a.pendenteDesde) a.pendenteDesde += delta;
    });
    mapStaff.forEach((a) => {
        a.t0 += delta;
    });
    state.pausado = false;
    motivoPausa = null;
    arrancarTemporizador();
}

function alternarPausa() {
    if (state.pausado) retomarSimulacao();
    else pausarSimulacao();
}

// As janelas param o turno enquanto estão abertas e só o retomam se foram elas a pará-lo:
// uma pausa do jogador ou a pausa inteligente continua depois de fechar a janela.
function pausarPorJanela() {
    pausarSimulacao('janela');
}

function retomarDaJanela() {
    if (motivoPausa === 'janela') retomarSimulacao();
}

// Barra de espaço = botão principal, exceto quando o foco está num controlo ou há uma janela aberta.
function janelaAberta() {
    return ['main-menu-overlay', 'help-overlay', 'relatorio-overlay', 'historia-overlay', 'ficha-overlay', 'preferences-overlay'].some(
        (id) => {
            const el = document.getElementById(id);
            return !!el && !el.hidden && getComputedStyle(el).display !== 'none';
        },
    );
}

document.addEventListener('keydown', (e) => {
    if (e.key !== ' ' || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || janelaAberta()) return;
    if (e.target instanceof Element && e.target.closest('button, a, input, select, textarea, summary, [role="button"], .clicavel')) return;
    e.preventDefault();
    acionarControloTurno();
});
