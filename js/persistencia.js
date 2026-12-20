// --- GRAVAR / CARREGAR JOGO E PREFERÊNCIAS (localStorage) ---

// Valores por omissão para campos que não existiam em jogos gravados antigos.
// Cada campo novo do state precisa de uma linha aqui. Testado em tests/persistencia.test.js.
function aplicarCompatibilidade(s) {
    if (!Array.isArray(s.equipment)) s.equipment = [];
    if (typeof s.equipSeq !== 'number') s.equipSeq = 1000;
    if (!s.turno) s.turno = turnoVazio();
    if (!s.turno.espera) s.turno.espera = turnoVazio().espera;
    if (typeof s.turno.eventosAdversos !== 'number') s.turno.eventosAdversos = 0;
    if (typeof s.autoAbrirFluxo !== 'boolean') s.autoAbrirFluxo = false;
    if (typeof s.pessoaSeq !== 'number') {
        const ids = [...(s.staff || []), ...(s.market || [])].map((p) => p.id);
        s.pessoaSeq = Math.max(200, ...ids.map((id) => id + 1));
    }
    return s;
}

// automatico = true: gravação no fim de cada turno, sem toast (o relatório do turno já tem um)
function salvarJogo(automatico = false) {
    try {
        localStorage.setItem('sns_manager_save', JSON.stringify({ ...state, timerId: null }));
    } catch (e) {
        mostrarToast('⚠️ Não foi possível gravar o jogo neste browser.');
        return false;
    }
    if (!automatico) mostrarToast('💾 Jogo Guardado com Sucesso!');
    return true;
}

function carregarJogoSalvo() {
    const saved = localStorage.getItem('sns_manager_save');
    if (saved) {
        Object.assign(state, JSON.parse(saved));
        aplicarCompatibilidade(state);
        setAutoFluxo(state.autoAbrirFluxo); // sincroniza preferência persistente
        aplicarPreferenciaAutoFluxo(); // atualiza a checkbox no ecrã
        recalcularCapacidades();
        mudarTema(state.theme || 'theme-comando');
        document.getElementById('main-menu-overlay').style.display = 'none';
        atualizarUI();
        mostrarToast('📂 Jogo Carregado com Sucesso!');
    } else {
        mostrarToast('⚠️ Nenhum jogo salvo encontrado!');
    }
}

function resetarDados() {
    if (confirm('Tem a certeza que deseja reiniciar o jogo?')) {
        localStorage.removeItem('sns_manager_save');
        location.reload();
    }
}

// Preferência de auto-abertura do Fluxo Tático (persistente entre sessões)
function setAutoFluxo(v) {
    state.autoAbrirFluxo = !!v;
    try {
        localStorage.setItem('sns_auto_fluxo', v ? '1' : '0');
    } catch (e) {}
}

function aplicarPreferenciaAutoFluxo() {
    try {
        const pref = localStorage.getItem('sns_auto_fluxo');
        if (pref !== null) state.autoAbrirFluxo = pref === '1';
    } catch (e) {}
    const chk = document.getElementById('chk-auto-fluxo');
    if (chk) chk.checked = !!state.autoAbrirFluxo;
}
