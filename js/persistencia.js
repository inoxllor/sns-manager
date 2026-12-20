// --- GRAVAR / CARREGAR JOGO E PREFERÊNCIAS (localStorage) ---

// Valores por omissão para campos que não existiam em jogos gravados antigos.
// Cada campo novo do state precisa de uma linha aqui. Testado em tests/persistencia.test.js.
function aplicarCompatibilidade(s) {
    if (!Array.isArray(s.equipment)) s.equipment = [];
    if (Array.isArray(s.staff)) {
        s.staff.forEach((p) => {
            if (!Array.isArray(p.perks)) p.perks = [];
        });
    }
    if (Array.isArray(s.market)) {
        s.market.forEach((p) => {
            if (!Array.isArray(p.perks)) p.perks = [];
        });
    }
    if (typeof s.equipSeq !== 'number') s.equipSeq = 1000;
    if (!s.turno) s.turno = { altas: 0, internados: 0, criticosPerdidos: 0, receita: 0, custos: 0 };
    if (typeof s.autoAbrirFluxo !== 'boolean') s.autoAbrirFluxo = false;
    return s;
}

// Identificadores de temporizadores não sobrevivem a um reload do browser.
// Mantém a indicação de turno em curso para que o temporizador seja recriado.
function prepararRetomaTurno(s) {
    const retomar = s.shiftRunning === true;
    s.timerId = null;
    s.pausado = false;
    return retomar;
}

function salvarJogo() {
    localStorage.setItem('sns_manager_save', JSON.stringify(state));
    mostrarToast('💾 Jogo Guardado com Sucesso!');
}

function carregarJogoSalvo() {
    const saved = localStorage.getItem('sns_manager_save');
    if (saved) {
        if (state.timerId) clearInterval(state.timerId); // evita dois temporizadores ao carregar durante um turno
        Object.assign(state, JSON.parse(saved));
        aplicarCompatibilidade(state);
        const retomarTurno = prepararRetomaTurno(state);
        pausaManual = false;
        setAutoFluxo(state.autoAbrirFluxo); // sincroniza preferência persistente
        aplicarPreferenciaAutoFluxo(); // atualiza a checkbox no ecrã
        recalcularCapacidades();
        mudarTema(state.theme || 'theme-comando');
        document.getElementById('main-menu-overlay').style.display = 'none';
        const btnStart = document.getElementById('btn-start');
        if (btnStart) btnStart.disabled = retomarTurno;
        const btnPausa = document.getElementById('btn-pausa');
        if (btnPausa) {
            btnPausa.classList.remove('active');
            btnPausa.setAttribute('aria-pressed', 'false');
        }
        atualizarUI();
        if (retomarTurno) state.timerId = setInterval(tickSimulacao, state.speed);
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
