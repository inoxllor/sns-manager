// --- MEDALHAS (motor, sem DOM): o que se ganha no fecho de cada turno ---
// As medalhas (data/conquistas.js) são do jogador e não do jogo gravado: ficam no browser, como os recordes, e valem
// para todos os espaços de gravação. Não dão dinheiro nem vantagens.

function lerConquistas() {
    try {
        const c = JSON.parse(localStorage.getItem('sns_conquistas'));
        return c && typeof c === 'object' && !Array.isArray(c) ? c : {};
    } catch (e) {
        return {};
    }
}

// Medalhas ganhas com este relatório que ainda não estavam em ganhas
function conquistasDoTurno(r, ganhas) {
    return CONQUISTAS.filter((c) => !Object.hasOwn(ganhas, c.id) && c.ganha(r, state));
}

// Guarda as medalhas novas do turno e devolve-as
function registarConquistas(r, data = dataLocalISO()) {
    const ganhas = lerConquistas();
    const novas = conquistasDoTurno(r, ganhas);
    if (!novas.length) return [];
    for (const c of novas) ganhas[c.id] = { data, hospital: state.hospitalName };
    try {
        localStorage.setItem('sns_conquistas', JSON.stringify(ganhas));
    } catch (e) {}
    return novas;
}
