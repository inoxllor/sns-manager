// --- MEDALHAS (interface): aviso no relatório e galeria no separador Liga SNS ---
// O motor está em js/conquistas.js e os textos em data/conquistas.js.

function htmlConquistasNovas(novas) {
    if (!novas?.length) return '';
    return `<div class="medalhas-novas" role="status">${novas
        .map(
            (c) =>
                `<div class="medalha ganha"><span class="medalha-emoji" aria-hidden="true">${c.emoji}</span><div><small>Medalha nova</small><strong>${c.nome}</strong><p>${c.frase}</p></div></div>`,
        )
        .join('')}</div>`;
}

function renderizarConquistas() {
    const ganhas = lerConquistas();
    const n = CONQUISTAS.filter((c) => ganhas[c.id]).length;
    setTxt('medalhas-total', `${n} de ${CONQUISTAS.length}`);
    const cartao = (c) => {
        const g = ganhas[c.id];
        if (!g)
            return `<li class="medalha"><span class="medalha-emoji" aria-hidden="true">${c.secreta ? '❔' : '🔒'}</span><div><strong>${c.secreta ? 'Medalha secreta' : c.nome}</strong><p>${c.secreta ? 'Descobre-se a jogar.' : c.como}</p></div></li>`;
        return `<li class="medalha ganha"><span class="medalha-emoji" aria-hidden="true">${c.emoji}</span><div><strong>${c.nome}</strong><p>${c.frase}</p><small>${c.como} ${g.data.split('-').reverse().join('/')}</small></div></li>`;
    };
    // As ganhas primeiro, sem mudar a ordem dentro de cada grupo
    desenharSeMudou(
        'medalhas-lista',
        [...CONQUISTAS]
            .sort((a, b) => !!ganhas[b.id] - !!ganhas[a.id])
            .map(cartao)
            .join(''),
    );
}
