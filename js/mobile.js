// --- INTERFACE EM ECRÃS PEQUENOS: vistas da urgência, folha "Mais" e secções recolhidas ---
// O desenho está no fim de sns-manager.css (até 820 px). No computador estas funções não mudam nada à vista.
const mqEcraPequeno = window.matchMedia('(max-width: 820px)');

function ecraPequeno() {
    return mqEcraPequeno.matches;
}

// Vistas da Urgência ao vivo: num ecrã pequeno mostra-se uma de cada vez, em vez de uma página muito longa
const VISTAS_URGENCIA = ['resumo', 'mapa', 'equipa', 'recursos'];
const VISTA_DA_SECCAO = { tactical: 'mapa', alocacao: 'recursos' };

function mudarVistaUrgencia(vista) {
    if (!VISTAS_URGENCIA.includes(vista)) return;
    document.getElementById('tab-simulacao').dataset.vista = vista;
    document.querySelectorAll('.vistas-urgencia button').forEach((b) => {
        const ativa = b.dataset.vista === vista;
        b.classList.toggle('active', ativa);
        b.setAttribute('aria-pressed', String(ativa));
    });
    if (vista === 'mapa') inicializarMapa();
}

// Botão da barra de vistas: além de mudar de vista, volta ao topo do conteúdo
function abrirVistaUrgencia(vista) {
    mudarVistaUrgencia(vista);
    window.scrollTo({ top: 0 });
}

// --- FOLHA "MAIS": o menu lateral do computador (gravar, menu, ajuda, tema, texto) ---
function alternarMais(abrir) {
    const app = document.querySelector('.app');
    const botao = document.getElementById('btn-mais');
    const aberta = app.classList.contains('mais-aberto');
    const mostrar = abrir ?? !aberta;
    if (mostrar === aberta) return;
    app.classList.toggle('mais-aberto', mostrar);
    botao.setAttribute('aria-expanded', String(mostrar));
    if (mostrar) document.querySelector('.sidebar-footer button').focus();
    else if (document.activeElement?.closest('.sidebar')) botao.focus();
}

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || janelaAberta()) return;
    alternarMais(false);
    if (ecraPequeno() && zonaSelecionada) fecharPainelMapa();
});
document.addEventListener('click', (e) => {
    // Tocar fora da folha fecha-a, e as ações dela também (exceto mudar o tema ou o tamanho do texto)
    if (!e.target.closest('.sidebar') || e.target.closest('.tab-btn, .sidebar-actions, .preferences-open')) alternarMais(false);
});

// Secções de consulta (registo, legenda, análise): abertas no computador, recolhidas em ecrãs pequenos
function ajustarSeccoesRecolhiveis() {
    document.querySelectorAll('details[data-recolher-mobile]').forEach((d) => {
        d.open = !ecraPequeno();
    });
}
mqEcraPequeno.addEventListener('change', () => {
    alternarMais(false);
    ajustarSeccoesRecolhiveis();
});
ajustarSeccoesRecolhiveis();
