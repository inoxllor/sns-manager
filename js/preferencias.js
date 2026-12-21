// Preferências visuais independentes do estado e das gravações da partida.
const PREFERENCIAS_VISUAIS_BASE = Object.freeze({
    altoContraste: false,
    movimentoReduzido: false,
    modoCompacto: false,
});

function normalizarPreferenciasVisuais(valor) {
    const origem = valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : {};
    return {
        altoContraste: origem.altoContraste === true,
        movimentoReduzido: origem.movimentoReduzido === true,
        modoCompacto: origem.modoCompacto === true,
    };
}

function lerPreferenciasVisuais() {
    try {
        return normalizarPreferenciasVisuais(
            JSON.parse(localStorage.getItem('sns_preferencias_visuais') || '{}'),
        );
    } catch (e) {
        return { ...PREFERENCIAS_VISUAIS_BASE };
    }
}

let preferenciasVisuais = lerPreferenciasVisuais();
let tamanhoLetra = 100;
const NIVEIS_TAMANHO_LETRA = [90, 100, 110, 125, 140];

function guardarPreferenciasVisuais() {
    try {
        localStorage.setItem('sns_preferencias_visuais', JSON.stringify(preferenciasVisuais));
    } catch (e) {}
}

function aplicarPreferenciasVisuais() {
    if (typeof document === 'undefined') return;

    document.body.classList.toggle('preferencia-alto-contraste', preferenciasVisuais.altoContraste);
    document.body.classList.toggle(
        'preferencia-movimento-reduzido',
        preferenciasVisuais.movimentoReduzido,
    );
    document.body.classList.toggle('preferencia-modo-compacto', preferenciasVisuais.modoCompacto);

    [
        ['pref-high-contrast', 'altoContraste'],
        ['pref-reduced-motion', 'movimentoReduzido'],
        ['pref-compact-layout', 'modoCompacto'],
    ].forEach(([id, chave]) => {
        const campo = document.getElementById(id);
        if (campo) campo.checked = preferenciasVisuais[chave];
    });
}

function atualizarPreferenciaVisual(chave, valor) {
    if (!Object.hasOwn(PREFERENCIAS_VISUAIS_BASE, chave)) return;

    preferenciasVisuais[chave] = valor === true;
    guardarPreferenciasVisuais();
    aplicarPreferenciasVisuais();
}

function abrirPreferencias() {
    const overlay = document.getElementById('preferences-overlay');
    if (!overlay) return;

    overlay.hidden = false;
    const fechar = overlay.querySelector('button[aria-label="Fechar preferências"]');
    if (fechar) fechar.focus();
}

function fecharPreferencias() {
    const overlay = document.getElementById('preferences-overlay');
    if (overlay) overlay.hidden = true;

    const abrir = document.querySelector('.preferences-open');
    if (abrir) abrir.focus();
}

function reporPreferencias() {
    preferenciasVisuais = { ...PREFERENCIAS_VISUAIS_BASE };
    tamanhoLetra = 100;

    try {
        localStorage.removeItem('sns_preferencias_visuais');
        localStorage.removeItem('sns_tamanho_letra');
    } catch (e) {}

    aplicarPreferenciasVisuais();
    definirTamanhoLetra(100);
}

function definirTamanhoLetra(valor) {
    tamanhoLetra = NIVEIS_TAMANHO_LETRA.reduce(
        (anterior, atual) =>
            Math.abs(atual - valor) < Math.abs(anterior - valor) ? atual : anterior,
        NIVEIS_TAMANHO_LETRA[0],
    );

    if (typeof document !== 'undefined') {
        document.documentElement.style.fontSize = tamanhoLetra + '%';
        ['font-size-value', 'preferences-font-value'].forEach((id) => {
            const elemento = document.getElementById(id);
            if (elemento) elemento.textContent = tamanhoLetra + '%';
        });

        const reset = document.getElementById('font-size-reset');
        if (reset) reset.setAttribute('aria-pressed', String(tamanhoLetra === 100));
    }

    try {
        localStorage.setItem('sns_tamanho_letra', String(tamanhoLetra));
    } catch (e) {}
}

function ajustarTamanhoLetra(passo) {
    const indice = NIVEIS_TAMANHO_LETRA.indexOf(tamanhoLetra);
    definirTamanhoLetra(
        NIVEIS_TAMANHO_LETRA[
            Math.max(0, Math.min(NIVEIS_TAMANHO_LETRA.length - 1, indice + passo))
        ],
    );
}

if (typeof window !== 'undefined') {
    Object.assign(window, {
        definirTamanhoLetra,
        ajustarTamanhoLetra,
        abrirPreferencias,
        fecharPreferencias,
        atualizarPreferenciaVisual,
        reporPreferencias,
    });
}

(function inicializarPreferencias() {
    try {
        const valorGuardado = Number(localStorage.getItem('sns_tamanho_letra'));
        if (NIVEIS_TAMANHO_LETRA.includes(valorGuardado)) tamanhoLetra = valorGuardado;
    } catch (e) {}

    if (typeof document !== 'undefined') {
        definirTamanhoLetra(tamanhoLetra);
        aplicarPreferenciasVisuais();
    }
})();
