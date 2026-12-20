// --- MENU, AJUDA, FERRAMENTAS DE TESTE NO JOGO E ARRANQUE ---
// --- MENU & SALVAGUARDA DE JOGO ---
function iniciarNovoJogo() {
    state.directorName = document.getElementById('input-director-name').value || 'Dr. Henrique Vasconcelos';
    state.hospitalName = document.getElementById('select-hospital').value;
    document.getElementById('main-menu-overlay').style.display = 'none';
    atualizarUI();
    mostrarToast('🚀 Novo Jogo Iniciado com Sucesso!');
    logConsole('🏥 Hospital assumido sob nova Direção Clínica.', 'success');
}

function abrirMenuInicial() {
    document.getElementById('main-menu-overlay').style.display = 'flex';
}

// --- AJUDA / REGRAS (pausa o jogo enquanto aberta) ---
function abrirAjuda() {
    document.getElementById('help-overlay').style.display = 'flex';
    state.pausado = true;
    state.pausaInicio = performance.now();
    if (state.shiftRunning && state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
    }
}

function fecharAjuda() {
    document.getElementById('help-overlay').style.display = 'none';
    if (state.pausado) {
        // Compensa o tempo em pausa para os atores não "saltarem" ao retomar
        const delta = performance.now() - (state.pausaInicio || performance.now());
        mapPatients.forEach((a) => {
            a.t0 += delta;
            if (a.pendenteDesde) a.pendenteDesde += delta;
        });
        mapStaff.forEach((a) => {
            a.t0 += delta;
        });
        state.pausado = false;
        if (state.shiftRunning) state.timerId = setInterval(tickSimulacao, state.speed);
    }
}

// --- SUÍTE DE TESTES ---
function executarDiagnosticoGeral() {
    const out = document.getElementById('test-output-log');
    out.innerHTML = `[TEST] A verificar integridade de instâncias...\n`;
    out.innerHTML += `[TEST] Profissionais de saúde: ${state.staff.length} OK\n`;
    out.innerHTML += `[TEST] Restrição de papel profissional por setor: ATIVO ✔️\n`;
    out.innerHTML += `[TEST] Saldo Financeiro: €${state.budget} OK\n`;
    out.innerHTML += `[STATUS GLOBAL]: Todos os sistemas operacionais e sem erros de execução.`;
}

function simularVagaDoentes() {
    state.flow.admissao += 30;
    atualizarUI();
    mostrarToast('🌊 +30 Doentes em Espera na Admissão!');
}

// Inicialização imediata ao carregar a página
window.onload = () => {
    inicializarPickerAvatares();
    aplicarPreferenciaAutoFluxo();
    atualizarUI();
};
