// --- CAPA DO MENU INICIAL: hospital em pixel art, desenhado em SVG (sem imagens externas) ---
// Só decoração: não usa o estado nem aleatorio(). As animações estão em sns-manager.css (.capa-*).
function desenharCapa() {
    const alvo = document.getElementById('menu-cena');
    if (!alvo) return;
    const r = (x, y, w, h, cor, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${cor}"${extra}/>`;
    let s = '';

    // Céu em faixas, lua e estrelas (posições fixas)
    ['#0b1030', '#111842', '#1a2356', '#27306b', '#3a3c7e'].forEach((cor, i) => {
        s += r(0, i * 14, 160, 14, cor);
    });
    s += r(128, 10, 10, 10, '#f4efcf') + r(126, 12, 14, 6, '#f4efcf') + r(131, 12, 3, 3, '#d9d2a8') + r(134, 16, 2, 2, '#d9d2a8');
    for (let i = 0; i < 26; i++) s += r((i * 37 + 11) % 158, (i * 23 + 5) % 50, 1, 1, i % 3 ? '#8f9bd6' : '#ffffff');

    // Cidade ao fundo
    [
        [0, 44, 14],
        [14, 52, 10],
        [118, 48, 12],
        [130, 40, 13],
        [143, 50, 17],
    ].forEach(([x, y, w]) => {
        s += r(x, y, w, 74 - y, '#161c44');
        for (let j = 0; j < 4; j++) s += r(x + 2 + ((j * 5) % (w - 3)), y + 4 + j * 5, 1, 2, '#e8b84a');
    });

    // Edifício: torre central com o H, duas alas e a entrada da urgência
    s += r(26, 40, 88, 34, '#c9d5e6') + r(26, 40, 88, 2, '#eef4fb') + r(54, 20, 32, 54, '#e3ebf5') + r(54, 20, 32, 2, '#ffffff');
    s += r(62, 25, 16, 14, '#0f8f7d') + r(66, 27, 2, 10, '#ffffff') + r(72, 27, 2, 10, '#ffffff') + r(68, 31, 4, 2, '#ffffff');
    for (let linha = 0; linha < 2; linha++) {
        for (let c = 0; c < 4; c++) {
            for (const x0 of [30, 90]) {
                const n = linha * 4 + c + (x0 === 90 ? 5 : 0);
                const luz = n % 3 !== 1;
                s += r(x0 + c * 6, 46 + linha * 9, 4, 5, luz ? '#ffd978' : '#33427a', n % 4 === 0 ? ' class="capa-janela"' : '');
            }
        }
    }
    for (let c = 0; c < 4; c++) s += r(58 + c * 7, 43, 4, 5, c === 2 ? '#33427a' : '#ffd978');
    s += r(52, 53, 36, 5, '#d63a4a') + r(52, 58, 36, 1, '#8d2030') + r(54, 59, 2, 15, '#7d8bab') + r(84, 59, 2, 15, '#7d8bab');
    s += r(62, 61, 16, 13, '#7fe3d4') + r(69, 61, 2, 13, '#3a4a7c');

    // Chão, passadeira e ambulância a chegar
    s += r(0, 74, 160, 3, '#4a5378') + r(0, 77, 160, 13, '#252b45');
    for (let x = 4; x < 160; x += 16) s += r(x, 83, 8, 1, '#8b93b5');
    s += `<g class="capa-ambulancia">${r(0, 69, 24, 11, '#ffffff')}${r(24, 73, 6, 7, '#ffffff')}${r(25, 74, 4, 3, '#7fc6ea')}${r(0, 75, 30, 2, '#f2c230')}${r(10, 70, 2, 4, '#1f7ad1')}${r(9, 71, 4, 2, '#1f7ad1')}${r(4, 79, 5, 4, '#10131f')}${r(21, 79, 5, 4, '#10131f')}${r(18, 67, 4, 2, '#4fb4ff', ' class="capa-luz"')}</g>`;

    alvo.innerHTML = `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
}
