// --- GRAVAR / CARREGAR JOGO E PREFERÊNCIAS (localStorage) ---

// Valores por omissão para campos que não existiam em jogos gravados antigos.
// Cada campo novo do state precisa de uma linha aqui. Testado em tests/persistencia.test.js.
function aplicarCompatibilidade(s) {
    if (!Array.isArray(s.equipment)) s.equipment = [];
    if (typeof s.equipSeq !== 'number') s.equipSeq = 1000;
    if (!s.turno) s.turno = { altas: 0, internados: 0, criticosPerdidos: 0, receita: 0, custos: 0 };
    if (typeof s.autoAbrirFluxo !== 'boolean') s.autoAbrirFluxo = false;
    return s;
}

function salvarJogo() {
    localStorage.setItem('sns_manager_save', JSON.stringify(state));
    mostrarToast('💾 Jogo Guardado com Sucesso!');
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
