// --- REDE REGIONAL (interface): ações durante o turno na Urgência, pedidos e memória no Gabinete ---
// O motor está em js/rede.js e os textos em data/rede.js.

const MOTIVO_REDE = {
    fora_do_turno: 'só durante o turno',
    em_curso: 'já há um desvio em curso',
    limite: 'só um desvio por turno',
    relacao: 'recusam: a relação está fraca',
    cheio: 'recusam: estão cheios',
    ninguem: 'ninguém à espera de cama',
};

function nivelRelacao(r) {
    if (r <= REDE.gesto.ma) return { nome: 'má', classe: 'rede-ma' };
    if (r >= REDE.gesto.boa) return { nome: 'boa', classe: 'rede-boa' };
    return { nome: 'cordial', classe: '' };
}

function htmlVizinho(v) {
    const n = nivelRelacao(v.relacao);
    return `<h4>${nomeVizinho(v.id)}</h4><p class="ficha-legenda">Relação <strong class="${n.classe}">${n.nome} (${Math.round(v.relacao)})</strong> · urgência a ${v.carga}%</p>`;
}

// Urgência ao vivo: pedir ajuda durante o turno
function renderizarRede() {
    const desvio = state.rede.desvio;
    const acoes = (v) => {
        const d = podeDesviar(v);
        const t = podeTransferir(v);
        const botao = (pode, acao, rotulo, detalhe) =>
            `<button type="button" class="btn-secondary" onclick="${acao}('${v.id}')" ${pode.ok ? '' : 'disabled'}>${rotulo}<small>${pode.ok ? detalhe : MOTIVO_REDE[pode.motivo]}</small></button>`;
        return `<div class="obra-botoes">
            ${botao(d, 'desviarAmbulanciasUI', 'Desviar ambulâncias', `−${Math.round((1 - REDE.desvio.afluencia) * 100)}% de doentes, ${REDE.desvio.minutos / 60} h`)}
            ${botao(t, 'transferirDoentesUI', t.ok ? `Transferir ${t.n}` : 'Transferir', t.ok ? `liberta macas · €${(t.n * REDE.transferir.custo).toLocaleString('pt-PT')}` : '')}</div>`;
    };
    desenharSeMudou(
        'rede-urgencia',
        `${desvio ? `<p class="rede-desvio">🚑 A desviar para: ${nomeVizinho(desvio.id)}.</p>` : ''}
        ${state.rede.vizinhos.map((v) => `<div class="obra">${htmlVizinho(v)}${acoes(v)}</div>`).join('')}
        <p class="ficha-legenda">Cada pedido gasta um pouco da relação. Recupera-se ajudando quando são eles a pedir.</p>`,
    );
}

function desviarAmbulanciasUI(id) {
    const r = desviarAmbulancias(id);
    mostrarToast(r.ok ? `🚑 Ambulâncias a caminho de ${nomeVizinho(id)}` : `⚠️ ${MOTIVO_REDE[r.motivo]}`);
    atualizarUI();
}

function transferirDoentesUI(id) {
    const r = transferirDoentes(id);
    mostrarToast(r.ok ? `🚑 ${r.n} doente(s) para ${nomeVizinho(id)}` : `⚠️ ${MOTIVO_REDE[r.motivo]}`);
    atualizarUI();
}

// Gabinete: o pedido por responder e o que cada vizinho guarda
function htmlPedidoRede() {
    const p = state.rede.pedido;
    const def = p && definicaoPedidoRede(p.id);
    if (!def) return '';
    return `<div class="obra obra-em-curso"><h4>Pedido: ${nomeVizinho(p.vizinho)}</h4><p>${def.texto}</p>
        <div class="obra-botoes">
            <button type="button" class="btn-success" onclick="responderPedidoRedeUI(true)">${def.rotulo}<small>${descreverEfeitos(def.aceitar)} · relação +${REDE.pedido.aceitar}</small></button>
            <button type="button" class="btn-secondary" onclick="responderPedidoRedeUI(false)">Recusar<small>relação −${Math.abs(REDE.pedido.recusar)}</small></button>
        </div><p class="ficha-legenda">Sem resposta até ao fim do próximo turno: relação −${Math.abs(REDE.pedido.semResposta)}.</p></div>`;
}

function renderizarRedeGabinete() {
    const memoria = (v) =>
        v.memoria.length
            ? `<ul class="rede-memoria">${v.memoria.map((m) => `<li>${m.texto} <small>turno ${m.turno} · ${m.valor > 0 ? '+' : '−'}${Math.abs(m.valor)}</small></li>`).join('')}</ul>`
            : '<p class="ficha-legenda">Ainda não há nada a recordar.</p>';
    desenharSeMudou(
        'gabinete-rede',
        `${htmlPedidoRede()}${state.rede.vizinhos.map((v) => `<div class="obra">${htmlVizinho(v)}${memoria(v)}</div>`).join('')}
        <p class="ficha-legenda">Com boa relação, os vizinhos ajudam sem ninguém pedir. Com má relação, mandam-te as ambulâncias deles.</p>`,
    );
}

function responderPedidoRedeUI(aceita) {
    if (!responderPedidoRede(aceita)) return;
    mostrarToast(aceita ? '🤝 Pedido aceite. Eles não se esquecem.' : '🤝 Pedido recusado. Eles também não se esquecem.');
    atualizarUI();
    renderizarGabinete();
}

function avisosRede(r) {
    if (!r) return [];
    const avisos = r.gestos.map((g) => `🤝 ${g}`);
    if (r.transferidos) avisos.push(`🚑 ${plural(r.transferidos, 'doente transferido', 'doentes transferidos')} para hospitais vizinhos.`);
    if (r.desvios) avisos.push('🚑 Desviaste ambulâncias para um hospital vizinho.');
    if (r.pedido) avisos.push(`🤝 ${r.pedido} pediu ajuda. Responde no Gabinete.`);
    return avisos;
}
