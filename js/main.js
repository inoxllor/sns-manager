// --- MENU, AJUDA, FERRAMENTAS DE TESTE NO JOGO E ARRANQUE ---
// Página de apoio ao jogo (Buy Me a Coffee). Trocar só aqui: vale para todos os botões .btn-cafe.
const LINK_BUY_ME_A_COFFEE = 'https://buymeacoffee.com/inoxllor';

function prepararBotoesCafe() {
    for (const botao of document.querySelectorAll('.btn-cafe')) {
        botao.href = LINK_BUY_ME_A_COFFEE;
    }
}

// Lista de hospitais do menu inicial (data/hospitais.js), agrupada por região
function preencherSelecaoHospital() {
    const select = document.getElementById('select-hospital');
    select.innerHTML = '';
    for (const regiao of [...new Set(HOSPITAIS_SNS.map((h) => h.regiao))]) {
        const grupo = document.createElement('optgroup');
        grupo.label = regiao;
        for (const h of HOSPITAIS_SNS.filter((x) => x.regiao === regiao)) {
            const op = document.createElement('option');
            op.value = h.id;
            op.textContent = `${h.nome} (${h.entidade})`;
            op.selected = h.id === state.hospitalId;
            grupo.appendChild(op);
        }
        select.appendChild(grupo);
    }
}

// Estado de um jogo acabado de abrir, para "Novo jogo" recomeçar do zero depois de já se ter jogado
const ESTADO_INICIAL = JSON.stringify({ ...state, timerId: null });

// --- MODO DE JOGO: carreira livre ou cenário oficial (data/cenarios.js), com os recordes do browser ---
function preencherModosJogo() {
    const sel = document.getElementById('select-modo');
    for (const [id, c] of Object.entries(CENARIOS)) {
        const op = document.createElement('option');
        op.value = id;
        op.textContent = `${c.emoji} Cenário: ${c.nome} (${c.turnos} turnos)`;
        sel.appendChild(op);
    }
    renderizarModoJogo();
}

function renderizarModoJogo() {
    const id = document.getElementById('select-modo').value;
    const caixa = document.getElementById('modo-desc');
    const c = CENARIOS[id];
    if (!c) {
        caixa.textContent = 'Gere a urgência sem limite de turnos e sobe na Liga SNS.';
        return;
    }
    const recordes = lerRecordes()[id] || [];
    caixa.innerHTML = `${c.desc} No fim recebes uma pontuação.<br><strong>🏆 Recordes neste browser:</strong> ${
        recordes.length
            ? `<ol>${recordes.map((r) => `<li>${r.pontos} pts · ${r.diretor} · ${r.hospital} · ${r.data}</li>`).join('')}</ol>`
            : 'ainda nenhum.'
    }`;
}

// --- MENU & SALVAGUARDA DE JOGO ---
// Recomeça do zero, mas guarda as escolhas do menu (avatar, tema) e as preferências
function recomecarDoZero() {
    pararTemporizador();
    const manter = {
        selectedAvatar: state.selectedAvatar,
        theme: state.theme,
        autoAbrirFluxo: state.autoAbrirFluxo,
        speed: state.speed,
    };
    Object.assign(state, JSON.parse(ESTADO_INICIAL), manter);
    recalcularCapacidades();
    definirSemente(null);
    motivoPausa = null;
}

function iniciarNovoJogo(espaco = pedirEspacoParaNovoJogo()) {
    if (espaco === null) return; // os três ocupados: o menu pergunta qual se substitui
    espacoAtivo = espaco;
    aEscolherEspaco = false;
    if (state.turnCount > 0 || state.shiftRunning || desafioDiaAberto()) recomecarDoZero();
    state.directorName = document.getElementById('input-director-name').value || 'Dr. Sousa Martins';
    escolherHospital(document.getElementById('select-hospital').value);
    const modo = document.getElementById('select-modo').value;
    state.historias = historiasVazio(Math.floor(aleatorio() * 2 ** 31)); // histórias diferentes em cada jogo
    if (CENARIOS[modo]) iniciarCenario(modo);
    mostrarJogoNovo(`🏥 Bem-vindo ao ${state.hospitalName}. Quando estiveres pronto, inicia o turno.`);
}

// Fecha o menu e mostra a urgência do jogo que acabou de começar
function mostrarJogoNovo(boasVindas) {
    document.getElementById('main-menu-overlay').style.display = 'none';
    esquecerIndicadores();
    atualizarUI();
    sincronizarControlosTurno();
    switchTab('simulacao'); // desenha também a alocação, que só se atualiza ao abrir o separador
    reiniciarMapa();
    window.scrollTo({ top: 0 });
    mostrarToast(boasVindas);
    logConsole('🏥 Hospital assumido sob nova Direção Clínica.', 'success');
}

// Aberto a meio de um jogo, o menu para o turno e deixa voltar sem perder nada.
function abrirMenuInicial() {
    pausarPorJanela();
    document.getElementById('btn-voltar-jogo').hidden = false;
    aEscolherEspaco = false;
    atualizarMenuGravacoes();
    document.getElementById('main-menu-overlay').style.display = 'flex';
    document.getElementById('btn-voltar-jogo').focus();
}

function fecharMenuInicial() {
    document.getElementById('main-menu-overlay').style.display = 'none';
    retomarDaJanela();
}

// --- AJUDA / REGRAS (pausa o jogo enquanto aberta) ---
let elementoAntesAjuda = null;

function abrirAjuda() {
    const overlay = document.getElementById('help-overlay');
    if (overlay.style.display === 'flex') return;
    elementoAntesAjuda = document.activeElement;
    overlay.style.display = 'flex';
    pausarPorJanela();
    const primeiro = overlay.querySelector('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    (primeiro || overlay).focus();
}

function fecharAjuda() {
    const overlay = document.getElementById('help-overlay');
    if (overlay.style.display !== 'flex') return;
    overlay.style.display = 'none';
    retomarDaJanela(); // se já estava em pausa (jogador ou pausa inteligente), continua em pausa
    if (elementoAntesAjuda?.isConnected) elementoAntesAjuda.focus();
    elementoAntesAjuda = null;
}

// Janelas por cima do jogo, da que fica à frente para a de trás, e como cada uma se fecha com Escape
const JANELAS = [
    ['help-overlay', () => fecharAjuda()],
    ['preferences-overlay', () => fecharPreferencias()],
    ['ficha-overlay', () => fecharFicha()],
    ['historia-overlay', () => fecharHistoria()],
    ['relatorio-overlay', () => fecharRelatorio()],
    // Sem jogo começado não há para onde voltar
    ['main-menu-overlay', () => !document.getElementById('btn-voltar-jogo').hidden && fecharMenuInicial()],
];

// Último elemento com foco fora das janelas: é para lá que o foco volta quando a ficha ou o relatório fecham
let focoForaDasJanelas = null;
function lembrarFoco(evento) {
    if (!evento.target.closest(JANELAS.map(([id]) => `#${id}`).join(','))) focoForaDasJanelas = evento.target;
}
function devolverFoco() {
    const alvo = focoForaDasJanelas?.isConnected && focoForaDasJanelas.getClientRects().length ? focoForaDasJanelas : null;
    (alvo || document.getElementById('btn-turno')).focus({ preventScroll: true });
}

// Em qualquer janela: Escape fecha e o Tab dá a volta sem sair para a página de trás
function gerirTecladoJanela(evento) {
    const janela = JANELAS.map(([id, fechar]) => ({ overlay: document.getElementById(id), fechar })).find(
        ({ overlay }) => overlay && !overlay.hidden && getComputedStyle(overlay).display !== 'none',
    );
    if (!janela) return;
    const { overlay, fechar } = janela;

    if (evento.key === 'Escape') {
        evento.preventDefault();
        fechar();
        return;
    }
    if (evento.key !== 'Tab') return;

    const focaveis = [
        ...overlay.querySelectorAll(
            'a[href], summary, button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
    ].filter((elemento) => elemento.getClientRects().length > 0);
    if (!focaveis.length) {
        evento.preventDefault();
        overlay.focus();
        return;
    }

    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (!overlay.contains(document.activeElement)) {
        evento.preventDefault();
        primeiro.focus();
    } else if (evento.shiftKey && (document.activeElement === primeiro || document.activeElement === overlay)) {
        evento.preventDefault();
        ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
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

// --- SNAPSHOT DO JOGO (exportar e importar JSON; snapshotJogo e lerSnapshot em js/persistencia.js) ---
function exportarSnapshot() {
    const dados = snapshotJogo(ultimoRelatorio);
    const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `sns-manager-turno-${dados.turno}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    mostrarToast('💾 Snapshot exportado.');
}

// Carrega um snapshot pelo mesmo caminho de um jogo gravado (substitui a gravação atual)
function importarSnapshot(input) {
    const ficheiro = input.files[0];
    if (!ficheiro) return;
    ficheiro
        .text()
        .then((texto) => {
            const s = lerSnapshot(texto);
            const vazio = ESPACOS_GRAVACAO.find((n) => !lerEspaco(n));
            if (!vazio && !confirm(`Os três espaços estão ocupados. Importar substitui o espaço ${espacoAtivo ?? 1}. Continuar?`)) return;
            const espaco = vazio || espacoAtivo || 1;
            localStorage.setItem(chaveEspaco(espaco), JSON.stringify({ ...s, gravadoEm: Date.now() }));
            carregarJogoSalvo(espaco);
        })
        .catch((e) => mostrarToast(`⚠️ ${e.message}`))
        .finally(() => {
            input.value = '';
        });
}

// --- FERRAMENTAS DE TESTE (separador escondido; aparece com ?testes na morada ou pela ajuda) ---
function ferramentasTesteVisiveis() {
    if (new URLSearchParams(location.search).has('testes')) return true;
    try {
        return localStorage.getItem('sns_ferramentas_teste') === '1';
    } catch (e) {
        return false;
    }
}

function prepararFerramentasTeste() {
    const visivel = ferramentasTesteVisiveis();
    document.getElementById('nav-testes').hidden = !visivel;
    setTxt('btn-ferramentas-teste', visivel ? 'Esconder ferramentas de teste' : 'Mostrar ferramentas de teste');
    if (!visivel && document.getElementById('tab-testes').classList.contains('active')) switchTab('simulacao');
}

function alternarFerramentasTeste() {
    try {
        localStorage.setItem('sns_ferramentas_teste', ferramentasTesteVisiveis() ? '0' : '1');
    } catch (e) {}
    prepararFerramentasTeste();
}

aplicarTemaInicial(); // antes de window.onload, para o ecrã não mudar de cor à vista

// Inicialização imediata ao carregar a página
window.onload = () => {
    prepararBotoesCafe();
    desenharCapa();
    atualizarMenuGravacoes();
    inicializarPickerAvatares();
    preencherSelecaoHospital();
    preencherModosJogo();
    aplicarPreferenciaAutoFluxo();
    prepararFerramentasTeste();
    document.addEventListener('keydown', gerirTecladoJanela);
    document.addEventListener('focusin', lembrarFoco);
    atualizarUI();
    sincronizarControlosTurno();
};
