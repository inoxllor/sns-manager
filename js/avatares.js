// --- AVATARES EM PIXEL ART (interface) ---
// Cada avatar é uma grelha de 16×16 píxeis desenhada por camadas. Os traços (pele, cabelo,
// penteado, olhos, boca, barba, óculos, acessórios, fundo) saem de um hash do índice, por
// isso o mesmo índice dá sempre a mesma cara e índices vizinhos dão caras muito diferentes.
// A roupa segue o papel do profissional (bata, farda); sem papel é o diretor (fato).
// NUM_AVATARES (js/config.js) define quantos há para escolher e sortear.

const AVATAR_PELES = ['#ffe0c4', '#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#a5673f', '#8d5524', '#5c3a21'];
const AVATAR_CABELOS = ['#1a1a1a', '#3b2a20', '#4a3728', '#6f4e37', '#8d5b4c', '#b5651d', '#d4a373', '#e9c46a', '#c0c0c0', '#eeeeee'];
// Cores raras (pintadas), usadas só numa pequena parte dos avatares
const AVATAR_CABELOS_PINTADOS = ['#e76f51', '#7c3aed', '#2563eb', '#db2777'];
const AVATAR_OLHOS = ['#111827', '#3b2a20', '#1e3a8a', '#166534'];
const AVATAR_FUNDOS = ['#111827', '#1e293b', '#1f2937', '#172554', '#14532d', '#3b0764', '#422006', '#0c4a6e', '#4c0519'];
const AVATAR_CAMISAS = ['#06b6d4', '#10b981', '#6366f1', '#f43f5e', '#ec4899', '#8b5cf6', '#3b82f6', '#f59e0b', '#64748b'];
const AVATAR_TOUCAS = ['#0ea5e9', '#22c55e', '#a855f7', '#f472b6', '#facc15'];
const AVATAR_ARMACOES = ['#0f172a', '#475569', '#92400e', '#94a3b8'];

// Roupa por papel: tipo de peça e cores possíveis
const AVATAR_ROUPA = {
    medico: { tipo: 'bata', cores: ['#f8fafc'] },
    enfermeiro: { tipo: 'farda', cores: ['#2563eb', '#1d4ed8', '#0891b2', '#4f46e5'] },
    auxiliar: { tipo: 'farda', cores: ['#16a34a', '#0d9488', '#65a30d', '#ca8a04'] },
    tecnico: { tipo: 'farda', cores: ['#7c3aed', '#9333ea', '#475569', '#be185d'] },
    diretor: { tipo: 'fato', cores: ['#1e293b', '#334155', '#1e3a8a', '#3f3f46', '#57534e'] },
};

const AVATAR_PENTEADOS = ['curto', 'franja', 'risca', 'comprido', 'careca', 'afro', 'coque', 'rabo', 'espetado', 'touca'];

// Gerador pseudo-aleatório determinístico a partir do índice (não mexe no aleatorio() do jogo)
function _sorteadorAvatar(idx) {
    let h = Math.imul((idx | 0) + 1, 0x9e3779b1) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return () => {
        h = (Math.imul(h ^ (h >>> 16), 0x45d9f3b) + 0x6d2b79f5) >>> 0;
        return (h >>> 8) / 16777216;
    };
}

function _escolher(lista, r) {
    return lista[Math.floor(r() * lista.length)];
}

// Escurece uma cor #rrggbb (fator 0–1) para sombras
function _escurecer(cor, fator) {
    const n = Number.parseInt(cor.slice(1), 16);
    const c = (d) => Math.round(((n >> d) & 255) * (1 - fator));
    return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0')}`;
}

// Traços do avatar: devolve um objeto com todas as escolhas
function tracosAvatar(idx, papel) {
    const r = _sorteadorAvatar(idx);
    const roupa = AVATAR_ROUPA[papel] || AVATAR_ROUPA.diretor;
    const penteado = _escolher(AVATAR_PENTEADOS, r);
    const pintado = r() < 0.08;
    return {
        pele: _escolher(AVATAR_PELES, r),
        cabelo: pintado ? _escolher(AVATAR_CABELOS_PINTADOS, r) : _escolher(AVATAR_CABELOS, r),
        penteado,
        touca: _escolher(AVATAR_TOUCAS, r),
        olhos: _escolher(AVATAR_OLHOS, r),
        sobrancelhas: r() < 0.6,
        boca: _escolher(['neutra', 'sorriso', 'sorriso', 'aberta', 'seria'], r),
        rubor: r() < 0.25,
        barba: r() < 0.35 ? _escolher(['bigode', 'barba', 'curta', 'pera'], r) : null,
        oculos: r() < 0.3 ? _escolher(['quadrados', 'redondos', 'meia-lua'], r) : null,
        armacao: _escolher(AVATAR_ARMACOES, r),
        brincos: r() < 0.2,
        fundo: _escolher(AVATAR_FUNDOS, r),
        tipoRoupa: roupa.tipo,
        roupa: _escolher(roupa.cores, r),
        camisa: _escolher(AVATAR_CAMISAS, r),
        acessorio: _escolher(['estetoscopio', 'cracha', 'caneta', 'mascara', null], r),
    };
}

// Desenha os traços numa grelha 16×16 de cores (null = transparente)
function grelhaAvatar(t) {
    const g = Array.from({ length: 16 }, () => new Array(16).fill(null));
    const px = (x, y, cor) => {
        if (x >= 0 && x < 16 && y >= 0 && y < 16) g[y][x] = cor;
    };
    const ret = (x, y, w, h, cor) => {
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) px(i, j, cor);
    };
    const sombraPele = _escurecer(t.pele, 0.18);
    const cab = t.cabelo;

    ret(0, 0, 16, 16, t.fundo);

    // Cabelo atrás da cabeça (comprido e rabo)
    if (t.penteado === 'comprido') ret(3, 4, 10, 9, cab);
    if (t.penteado === 'rabo') ret(11, 5, 2, 5, cab);

    // Tronco e roupa
    ret(2, 12, 12, 4, t.roupa);
    ret(1, 13, 14, 3, t.roupa);
    if (t.tipoRoupa === 'bata') {
        // camisa por baixo da bata, com gola em V
        ret(6, 12, 4, 4, t.camisa);
        px(7, 15, '#cbd5e1');
        px(5, 13, '#cbd5e1');
        px(10, 13, '#cbd5e1');
    } else if (t.tipoRoupa === 'fato') {
        // camisa branca e gravata
        ret(6, 12, 4, 2, '#f8fafc');
        px(7, 12, t.camisa);
        px(8, 12, t.camisa);
        ret(7, 13, 2, 3, t.camisa);
    } else {
        // farda com decote em V e bolso
        ret(7, 12, 2, 1, t.pele);
        px(7, 13, _escurecer(t.roupa, 0.3));
        px(8, 13, _escurecer(t.roupa, 0.3));
        ret(3, 14, 2, 1, _escurecer(t.roupa, 0.25));
    }

    // Pescoço, cara e orelhas
    ret(6, 11, 4, 1, sombraPele);
    ret(4, 4, 8, 6, t.pele);
    ret(5, 10, 6, 1, t.pele);
    px(3, 7, t.pele);
    px(12, 7, t.pele);
    px(3, 8, sombraPele);
    px(12, 8, sombraPele);
    px(4, 9, sombraPele);
    px(11, 9, sombraPele);

    // Penteado
    switch (t.penteado) {
        case 'curto':
            ret(5, 2, 6, 1, cab);
            ret(4, 3, 8, 1, cab);
            px(4, 4, cab);
            px(11, 4, cab);
            break;
        case 'franja':
            ret(5, 2, 6, 1, cab);
            ret(4, 3, 8, 2, cab);
            px(4, 5, cab);
            px(11, 5, cab);
            break;
        case 'risca':
            ret(5, 2, 6, 1, cab);
            ret(4, 3, 8, 1, cab);
            ret(4, 4, 4, 1, cab);
            px(11, 4, cab);
            px(4, 5, cab);
            break;
        case 'comprido':
            ret(5, 2, 6, 1, cab);
            ret(4, 3, 8, 2, cab);
            ret(3, 4, 1, 8, cab);
            ret(12, 4, 1, 8, cab);
            break;
        case 'careca':
            ret(5, 3, 6, 1, t.pele);
            px(6, 3, _escurecer(t.pele, -0.12));
            px(4, 5, cab);
            px(4, 6, cab);
            px(11, 5, cab);
            px(11, 6, cab);
            break;
        case 'afro':
            ret(5, 0, 6, 1, cab);
            ret(4, 1, 8, 1, cab);
            ret(3, 2, 10, 3, cab);
            ret(3, 5, 1, 3, cab);
            ret(12, 5, 1, 3, cab);
            break;
        case 'coque':
            ret(7, 0, 2, 1, cab);
            ret(6, 1, 4, 1, cab);
            ret(5, 2, 6, 1, cab);
            ret(4, 3, 8, 1, cab);
            px(4, 4, cab);
            px(11, 4, cab);
            break;
        case 'rabo':
            ret(5, 2, 6, 1, cab);
            ret(4, 3, 8, 1, cab);
            ret(4, 4, 3, 1, cab);
            px(11, 4, cab);
            ret(12, 4, 1, 2, cab);
            break;
        case 'espetado':
            px(5, 1, cab);
            px(7, 1, cab);
            px(9, 1, cab);
            ret(4, 2, 8, 2, cab);
            px(4, 4, cab);
            px(11, 4, cab);
            break;
        case 'touca':
            ret(5, 1, 6, 1, t.touca);
            ret(4, 2, 8, 2, t.touca);
            ret(4, 4, 8, 1, _escurecer(t.touca, 0.25));
            break;
    }

    // Sobrancelhas e olhos
    if (t.sobrancelhas) {
        const corSobr = t.penteado === 'touca' ? _escurecer(t.pele, 0.5) : cab;
        ret(5, 6, 2, 1, corSobr);
        ret(9, 6, 2, 1, corSobr);
    }
    px(6, 7, t.olhos);
    px(9, 7, t.olhos);

    // Óculos
    const arm = t.armacao;
    if (t.oculos === 'quadrados') {
        ret(5, 6, 6, 1, arm);
        px(5, 7, arm);
        ret(7, 7, 2, 1, arm);
        px(10, 7, arm);
        ret(5, 8, 2, 1, arm);
        ret(9, 8, 2, 1, arm);
    } else if (t.oculos === 'redondos') {
        px(5, 7, arm);
        ret(7, 7, 2, 1, arm);
        px(10, 7, arm);
        px(6, 8, arm);
        px(9, 8, arm);
        px(6, 6, arm);
        px(9, 6, arm);
    } else if (t.oculos === 'meia-lua') {
        ret(5, 8, 2, 1, arm);
        ret(9, 8, 2, 1, arm);
        ret(7, 7, 2, 1, arm);
    }

    // Rubor
    if (t.rubor && !t.oculos) {
        px(5, 8, '#f9a8a8');
        px(10, 8, '#f9a8a8');
    }

    // Barba e bigode
    const corBarba = t.penteado === 'touca' ? '#3b2a20' : cab;
    if (t.barba === 'barba') {
        ret(4, 8, 1, 2, corBarba);
        ret(11, 8, 1, 2, corBarba);
        ret(5, 9, 6, 2, corBarba);
        ret(6, 8, 4, 1, corBarba);
    } else if (t.barba === 'curta') {
        ret(5, 10, 6, 1, _escurecer(t.pele, 0.35));
        px(4, 9, _escurecer(t.pele, 0.35));
        px(11, 9, _escurecer(t.pele, 0.35));
    } else if (t.barba === 'bigode') {
        ret(6, 8, 4, 1, corBarba);
    } else if (t.barba === 'pera') {
        ret(7, 10, 2, 1, corBarba);
    }

    // Boca
    const corBoca = '#7f1d1d';
    if (t.boca === 'sorriso') {
        px(6, 8, t.barba === 'bigode' || t.barba === 'barba' ? corBarba : corBoca);
        px(9, 8, t.barba === 'bigode' || t.barba === 'barba' ? corBarba : corBoca);
        ret(7, 9, 2, 1, corBoca);
    } else if (t.boca === 'aberta') {
        ret(7, 9, 2, 1, '#450a0a');
    } else if (t.boca === 'seria') {
        ret(6, 9, 4, 1, _escurecer(t.pele, 0.45));
    } else {
        ret(7, 9, 2, 1, corBoca);
    }

    // Brincos
    if (t.brincos) {
        px(3, 9, '#facc15');
        px(12, 9, '#facc15');
    }

    // Acessórios
    if (t.acessorio === 'estetoscopio') {
        const tubo = '#94a3b8';
        px(5, 12, tubo);
        px(5, 13, tubo);
        px(6, 14, tubo);
        px(9, 14, tubo);
        px(10, 13, tubo);
        px(10, 12, tubo);
        px(6, 15, '#e2e8f0');
    } else if (t.acessorio === 'cracha') {
        px(11, 13, '#f8fafc');
        px(11, 14, '#0ea5e9');
    } else if (t.acessorio === 'caneta') {
        px(4, 13, '#dc2626');
        px(4, 14, '#1e293b');
    } else if (t.acessorio === 'mascara' && t.tipoRoupa !== 'fato') {
        ret(5, 11, 6, 1, '#7dd3fc');
    }

    return g;
}

// SVG do avatar: junta píxeis iguais seguidos numa linha num só retângulo
function gerarPixelAvatarSVG(idx, papel) {
    const g = grelhaAvatar(tracosAvatar(idx, papel));
    let rects = '';
    for (let y = 0; y < 16; y++) {
        let x = 0;
        while (x < 16) {
            const cor = g[y][x];
            let w = 1;
            while (x + w < 16 && g[y][x + w] === cor) w++;
            if (cor) rects += `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${cor}"/>`;
            x += w;
        }
    }
    return `<svg viewBox="0 0 16 16" width="100%" height="100%" shape-rendering="crispEdges" style="image-rendering: pixelated;">${rects}</svg>`;
}

function inicializarPickerAvatares() {
    const picker = document.getElementById('avatar-picker');
    picker.innerHTML = '';
    for (let i = 0; i < NUM_AVATARES; i++) {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'avatar-option';
        botao.setAttribute('role', 'radio');
        botao.setAttribute('aria-label', `Avatar ${i + 1}`);
        botao.innerHTML = gerarPixelAvatarSVG(i);
        botao.onclick = () => escolherAvatar(i);
        picker.appendChild(botao);
    }
    escolherAvatar(state.selectedAvatar);
    picker.onkeydown = (e) => {
        const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!passo) return;
        e.preventDefault();
        escolherAvatar((state.selectedAvatar + passo + NUM_AVATARES) % NUM_AVATARES);
        picker.children[state.selectedAvatar].focus();
    };
}

// O Tab para só no avatar escolhido; as setas mudam a escolha (padrão dos grupos de opções)
function escolherAvatar(i) {
    state.selectedAvatar = i;
    [...document.getElementById('avatar-picker').children].forEach((el, n) => {
        el.classList.toggle('selected', n === i);
        el.setAttribute('aria-checked', String(n === i));
        el.tabIndex = n === i ? 0 : -1;
    });
}
