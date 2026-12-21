// --- TUTELA (interface): objetivos da época no gabinete, fim de época no relatório, despedimento ---
// O motor está em js/tutela.js.

function formatarObjetivo(unidade, v) {
    if (v === null || v === undefined) return '—';
    if (unidade === '€') return `${v < 0 ? '−' : ''}€${Math.abs(Math.round(v)).toLocaleString('pt-PT')}`;
    if (unidade === 'º') return `${v}º`;
    return `${v.toLocaleString('pt-PT')}${unidade === 'min' ? ' min' : unidade}`;
}

function htmlObjetivos(objetivos) {
    return objetivos
        .map(
            (o) => `<li class="${o.cumprido ? 'obj-ok' : 'obj-mau'}">
                <span>${o.emoji} ${o.nome}</span>
                <span class="obj-valor">${formatarObjetivo(o.unidade, o.valor)} <small>/ meta ${o.sentido === 'min' ? '≤' : '≥'} ${formatarObjetivo(o.unidade, o.meta)}</small></span>
                <span>${o.cumprido ? '✅' : '❌'}</span>
            </li>`,
        )
        .join('');
}

function renderizarTutela() {
    const el = document.getElementById('gabinete-tutela');
    if (!el) return;
    const t = state.tutela;
    const restam = TUTELA.turnosPorEpoca - t.turnoNaEpoca;
    const conf = t.confianca;
    const classe = conf >= 60 ? 'nota-alta' : conf >= 30 ? 'nota-media' : 'nota-baixa';
    el.innerHTML = `
        <p class="ficha-legenda">Época ${t.epoca} · faltam ${restam} turno(s) · cada objetivo cumprido vale €${TUTELA.premioPorObjetivo.toLocaleString('pt-PT')}</p>
        <ul class="tutela-objetivos">${htmlObjetivos(objetivosTutela())}</ul>
        <div class="ficha-linha"><span>Confiança da tutela</span><span class="ficha-barra"><span style="width:${conf}%"></span></span><span class="ficha-nota ${classe}">${conf}</span></div>
        <p class="ficha-legenda">Abaixo de ${TUTELA.limiteDespedimento} no fim de uma época, o diretor é despedido.${t.exigencia ? ` Nível de exigência ${t.exigencia}.` : ''}</p>`;
}

// Bloco do fim da época no relatório do turno
function htmlEpocaRelatorio(f) {
    const acao = f.despedido
        ? '<p><button class="btn-success" onclick="fecharRelatorio(); abrirMenuInicial()">Procurar outro hospital (novo jogo)</button></p>'
        : '';
    return `<div class="rel-cenario-fim ${f.despedido ? 'rel-despedido' : ''}">
        <h2>🏛️ Fim da época ${f.epoca}: ${f.cumpridos} de ${f.total} objetivos</h2>
        <p>${f.mensagem}</p>
        <ul class="tutela-objetivos">${htmlObjetivos(f.objetivos)}</ul>
        <p>Prémio €${f.premio.toLocaleString('pt-PT')} · confiança ${f.variacaoConfianca >= 0 ? '+' : '−'}${Math.abs(f.variacaoConfianca)} → ${f.confianca}%</p>
        ${acao}
    </div>`;
}
