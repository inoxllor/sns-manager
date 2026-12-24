// --- TUTELA E IMPRENSA (interface do gabinete): objetivos da época, fim de época no relatório, despedimento,
// notícias e conferências de imprensa. Os motores estão em js/tutela.js e js/imprensa.js.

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
        <div class="ficha-linha"><span>Época</span>${htmlBarra(t.turnoNaEpoca, TUTELA.turnosPorEpoca, `Época: ${t.turnoNaEpoca} de ${TUTELA.turnosPorEpoca} turnos`)}<span>${t.turnoNaEpoca}/${TUTELA.turnosPorEpoca}</span></div>
        <ul class="tutela-objetivos">${htmlObjetivos(objetivosTutela())}</ul>
        <div class="ficha-linha"><span>Confiança da tutela</span><span class="ficha-barra"><span style="width:${conf}%"></span></span><span class="ficha-nota ${classe}">${conf}</span></div>
        <p class="ficha-legenda">Abaixo de ${TUTELA.limiteDespedimento} no fim de uma época, o diretor é despedido.${t.exigencia ? ` Nível de exigência ${t.exigencia}.` : ''}</p>`;
}

// Bloco do fim da época no relatório do turno
function htmlEpocaRelatorio(f) {
    const acao = f.despedido
        ? `<p>${state.carreira?.propostas.length ? '<button class="btn-success" onclick="fecharRelatorio(); switchTab(\'gabinete\')">Ver as propostas de outros hospitais</button> ' : ''}<button class="btn-secondary" onclick="fecharRelatorio(); abrirMenuInicial()">Novo jogo</button></p>`
        : '';
    return `<div class="rel-cenario-fim ${f.despedido ? 'rel-despedido' : ''}">
        <h2>🏛️ Fim da época ${f.epoca}: ${f.cumpridos} de ${f.total} objetivos</h2>
        <p>${f.mensagem}</p>
        <ul class="tutela-objetivos">${htmlObjetivos(f.objetivos)}</ul>
        <p>Prémio €${f.premio.toLocaleString('pt-PT')} · confiança ${f.variacaoConfianca >= 0 ? '+' : '−'}${Math.abs(f.variacaoConfianca)} → ${f.confianca}%</p>
        ${acao}
    </div>`;
}

// --- IMPRENSA ---
function descreverEfeitosImprensa(ef) {
    const partes = [];
    const sinal = (v) => `${v > 0 ? '+' : '−'}${Math.abs(v)}`;
    if (ef.reputacao) partes.push(`reputação ${sinal(ef.reputacao)}`);
    if (ef.confianca) partes.push(`tutela ${sinal(ef.confianca)}`);
    if (ef.moral) partes.push(`moral da equipa ${sinal(ef.moral)}`);
    return partes.join(' · ') || 'sem efeitos';
}

function renderizarImprensa() {
    const el = document.getElementById('gabinete-imprensa');
    if (!el) return;
    const im = state.imprensa;
    let html = '';
    if (im.conferencia) {
        const c = im.conferencia;
        const respostas = NOTICIAS[c.tipo].respostas
            .map(
                (r, i) =>
                    `<button class="btn-secondary" onclick="responderImprensaUI(${i})">${r.texto}<small>${descreverEfeitosImprensa(r.efeitos)}</small></button>`,
            )
            .join('');
        html += `<div class="gabinete-assunto conferencia">
            <h4>🎤 Conferência de imprensa</h4>
            <div class="gabinete-meta">responde em ${Math.max(0, c.prazo - state.turnCount)} turno(s); sem resposta: ${descreverEfeitosImprensa(SEM_COMENTARIOS)}</div>
            <p>${c.pergunta}</p>
            <div class="gabinete-opcoes">${respostas}</div>
        </div>`;
    }
    html += im.noticias.length
        ? `<ul class="imprensa-lista">${im.noticias
              .slice(0, 6)
              .map((n) => `<li class="${n.tom === 'boa' ? 'obj-ok' : 'obj-mau'}"><small>T${n.turno}</small> ${n.titulo}</li>`)
              .join('')}</ul>`
        : '<p class="gabinete-vazio">Sem notícias sobre o hospital. Tempos dentro da meta trazem boa imprensa; mortes e esperas longas trazem má.</p>';
    el.innerHTML = html;
}

function responderImprensaUI(indice) {
    const r = responderImprensa(indice);
    if (!r.ok) return;
    mostrarToast(`🎤 Resposta dada: ${descreverEfeitosImprensa(r.efeitos)}`);
    atualizarUI();
}
