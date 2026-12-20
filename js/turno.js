// --- CONTROLO DO TURNO NO BROWSER (temporizador, botões, mensagens) ---
// A lógica de cada passo está em js/simulacao.js.
function iniciarTurno() {
    if (state.shiftRunning) return;
    prepararTurno();
    document.getElementById('btn-start').disabled = true;
    logConsole('▶️ Turno de 12 horas iniciado. Entrada de urgências ativa.', 'success');
    state.timerId = setInterval(tickSimulacao, state.speed);
    if (state.autoAbrirFluxo) switchTab('tactical');
}

function tickSimulacao() {
    passoSimulacao();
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
        `   💸 Custos: €${r.custosTotal.toLocaleString()} (salários €${r.totalSalarios.toLocaleString()}${r.penalRep ? ' + penal. reputação €' + r.penalRep.toLocaleString() : ''}${r.multas ? ' + multas €' + r.multas.toLocaleString() : ''})`,
        'alert',
    );
    logConsole(
        `   ${r.saldoTurno >= 0 ? '📈' : '📉'} Saldo do turno: €${r.saldoTurno.toLocaleString()} · Tesouraria: €${state.budget.toLocaleString()}`,
        r.saldoTurno >= 0 ? 'success' : 'alert',
    );

    mostrarToast(`🏁 Turno finalizado · Saldo ${r.saldoTurno >= 0 ? '+' : ''}€${r.saldoTurno.toLocaleString()}`);
    document.getElementById('btn-start').disabled = false;
    atualizarUI();
}
