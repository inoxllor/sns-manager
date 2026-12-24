// Medições de acessibilidade usadas pelos perfis simulados (tools/browser/perfis.js). Correm dentro da página.

// Textos visíveis com contraste abaixo do mínimo da WCAG AA (4,5:1; 3:1 em letra grande).
// Só avalia fundos de cor sólida: sobre imagens e gradientes não há um valor único.
function textosSemContraste() {
    const canal = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    const lum = ([r, g, b]) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
    const cx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    const ler = (cor) => {
        cx.clearRect(0, 0, 1, 1);
        cx.fillStyle = cor;
        cx.fillRect(0, 0, 1, 1);
        const d = cx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
    };
    const maus = new Set();
    const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (textos.nextNode()) {
        const texto = textos.currentNode.textContent.trim();
        const el = textos.currentNode.parentElement;
        if (!/[\p{L}\d]/u.test(texto) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (el.closest(':disabled, [aria-disabled="true"], option, .so-leitor, [aria-hidden="true"], .toast')) continue;
        let fundo = null;
        let opacidade = 1;
        for (let n = el; n && !fundo; n = n.parentElement) {
            const s = getComputedStyle(n);
            opacidade *= Number(s.opacity);
            const c = ler(s.backgroundColor);
            if (s.backgroundImage !== 'none' || (c[3] > 0.3 && c[3] <= 0.95)) break;
            if (c[3] > 0.95) fundo = c;
        }
        if (!fundo) continue;
        const estilo = getComputedStyle(el);
        const cor = ler(estilo.color);
        const a = cor[3] * opacidade;
        const [x, y] = [lum(cor.slice(0, 3).map((v, i) => v * a + fundo[i] * (1 - a))), lum(fundo)];
        const contraste = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
        const px = Number.parseFloat(estilo.fontSize);
        const minimo = px >= 24 || (px >= 18.66 && Number(estilo.fontWeight) >= 700) ? 3 : 4.5;
        if (contraste < minimo) maus.add(`"${texto.slice(0, 30)}" ${contraste.toFixed(2)}:1`);
    }
    return [...maus];
}

// Controlos visíveis sem nome para leitores de ecrã ou que o teclado não alcança
function controlosInacessiveis() {
    const maus = [];
    for (const e of document.querySelectorAll('button, a[href], input, select, textarea, summary, [onclick]')) {
        if (!e.checkVisibility()) continue;
        const campo = /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName);
        const nome =
            e.getAttribute('aria-label') ||
            [...(e.labels || [])].map((l) => l.textContent.trim()).join('') ||
            (!campo && e.textContent.trim()) ||
            e.title;
        const teclado = campo || /^(BUTTON|A|SUMMARY)$/.test(e.tagName) || e.tabIndex >= 0;
        // O clique no fundo da janela é um atalho: a janela tem botão de fechar e Escape
        if (e.getAttribute('role') === 'dialog') continue;
        if (!nome || !teclado) maus.push(`${nome ? 'sem teclado' : 'sem nome'}: ${e.outerHTML.slice(0, 90)}`);
    }
    return maus;
}

// Onde está o foco: tem de se ver, ter indicador e não ficar por baixo de nada
function focoAtual() {
    const e = document.activeElement;
    if (!e || e === document.body) return null;
    const r = e.getBoundingClientRect();
    const topo = document.elementFromPoint(
        Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)),
        Math.min(innerHeight - 2, Math.max(1, r.top + Math.min(r.height / 2, 20))),
    );
    const s = getComputedStyle(e);
    return {
        id: e.id || e.textContent.trim().slice(0, 30),
        janela: e.closest('[role="dialog"], #main-menu-overlay')?.id || null,
        indicador: (s.outlineStyle !== 'none' && Number.parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none',
        tapado: !topo || !(e.contains(topo) || topo.contains(e) || topo.closest('label')?.contains(e) || topo.closest('.toast')),
    };
}

module.exports = { textosSemContraste, controlosInacessiveis, focoAtual };
