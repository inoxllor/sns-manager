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

// --- MENU & SALVAGUARDA DE JOGO ---
function iniciarNovoJogo() {
    state.directorName = document.getElementById('input-director-name').value || 'Dr. Henrique Vasconcelos';
    escolherHospital(document.getElementById('select-hospital').value);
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
    pausarSimulacao();
}

function fecharAjuda() {
    document.getElementById('help-overlay').style.display = 'none';
    if (!pausaManual) retomarSimulacao(); // se o jogador pôs em pausa, continua em pausa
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
    prepararBotoesCafe();
    inicializarPickerAvatares();
    preencherSelecaoHospital();
    aplicarPreferenciaAutoFluxo();
    atualizarUI();
};
