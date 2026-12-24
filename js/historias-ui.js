// --- HISTÓRIAS (interface): janela do caso, cartão pendente na Urgência, diário no Gabinete e bloco do relatório ---
// O motor está em js/historias.js e os textos em data/doentes.js.

// A janela abre sozinha uma vez por cena; depois de fechada sem decisão, abre-se pelo cartão
let historiaMostrada = false;

function htmlEfeitosOpcao(o) {
    const sabe = o.efeitos ? descreverEfeitos(o.efeitos) : '';
    const resto = o.omissao ? 'é o que acontece se não decidires' : '';
    return [sabe, resto].filter(Boolean).join(' · ') || 'sem custo imediato';
}

function abrirHistoria() {
    const def = definicaoHistoria(state.historias.ativa?.id);
    const cena = cenaDaHistoria(state.historias.ativa);
    if (!cena) return;
    historiaMostrada = true;
    pausarPorJanela();
    document.getElementById('historia-conteudo').innerHTML = `
        <div class="historia-topo"><span class="historia-emoji" aria-hidden="true">${def.emoji}</span>
            <div><h1 id="historia-titulo">${def.nome}</h1><small>${NOME_SECTOR_CURTO[def.sector]} · ${horaRelogio()}</small></div></div>
        <p id="historia-texto" class="historia-texto">${cena.texto}</p>
        <div class="gabinete-opcoes historia-opcoes">${cena.opcoes
            .map(
                (o, i) =>
                    `<button type="button" class="btn-secondary" onclick="decidirHistoriaUI(${i})">${o.rotulo}<small>${htmlEfeitosOpcao(o)}</small></button>`,
            )
            .join('')}</div>
        <button type="button" class="btn-secondary btn-mini" onclick="fecharHistoria()">Decidir mais tarde neste turno</button>`;
    const ov = document.getElementById('historia-overlay');
    ov.hidden = false;
    ov.focus({ preventScroll: true }); // na janela, não num botão: uma tecla premida ao acaso não decide
    ov.querySelector('.relatorio-card').scrollTop = 0;
}

function decidirHistoriaUI(indice) {
    const e = decidirHistoria(indice);
    if (!e) return;
    historiaMostrada = false;
    document.getElementById('historia-conteudo').innerHTML = `
        <div class="historia-topo"><span class="historia-emoji" aria-hidden="true">${e.emoji}</span>
            <div><h1 id="historia-titulo">${e.nome}</h1><small>${e.opcao}</small></div></div>
        <p id="historia-texto" class="historia-texto">${e.texto}</p>
        <p class="historia-efeitos">${e.efeitos}</p>
        ${e.continua ? '<p class="historia-continua">Esta história ainda não acabou.</p>' : ''}
        <button type="button" class="btn-success" onclick="fecharHistoria()">Voltar à urgência</button>`;
    document.querySelector('#historia-conteudo .btn-success').focus();
    atualizarUI();
}

function fecharHistoria() {
    document.getElementById('historia-overlay').hidden = true;
    atualizarUI();
    retomarDaJanela();
    devolverFoco();
}

// Urgência ao vivo: caso por decidir (também depois de carregar um jogo a meio do turno)
function renderizarHistoriaPendente() {
    const cena = cenaDaHistoria(state.historias.ativa);
    const cartao = document.getElementById('historia-card');
    if (!cena) historiaMostrada = false;
    cartao.hidden = !cena;
    if (!cena) return;
    const def = definicaoHistoria(state.historias.ativa.id);
    desenharSeMudou(
        'historia-pendente',
        `<p class="historia-resumo"><span aria-hidden="true">${def.emoji}</span> <strong>${def.nome}</strong> · ${NOME_SECTOR_CURTO[def.sector]}</p>
        <button type="button" class="btn-success" onclick="abrirHistoria()">Ver o caso e decidir</button>
        <p class="ficha-legenda">Sem decisão até ao fim do turno: ${(cena.opcoes.find((o) => o.omissao) || cena.opcoes.at(-1)).rotulo}.</p>`,
    );
}

function htmlEntradaHistoria(e) {
    return `<li><span class="historia-emoji-mini" aria-hidden="true">${e.emoji}</span><div><strong>${e.nome}</strong> <small>turno ${e.turno}</small>
        <div>${e.opcao}${e.automatico ? ' (sem decisão)' : ''}. ${e.texto}</div><small>${e.efeitos}${e.continua ? ' · continua' : ''}</small></div></li>`;
}

function renderizarHistorias() {
    const el = document.getElementById('gabinete-historias');
    if (!el) return;
    const { diario } = state.historias;
    el.innerHTML = diario.length
        ? `<ul class="historias-lista">${diario.slice(0, 6).map(htmlEntradaHistoria).join('')}</ul>${
              diario.length > 6
                  ? `<details class="historias-antigas"><summary>Ver mais ${diario.length - 6}</summary><ul class="historias-lista">${diario.slice(6).map(htmlEntradaHistoria).join('')}</ul></details>`
                  : ''
          }`
        : '<p class="gabinete-vazio">Ainda sem histórias. A partir do segundo turno, alguns doentes vão precisar de uma decisão tua.</p>';
}

function htmlHistoriasRelatorio(lista) {
    if (!lista?.length) return '';
    return `<ul class="historias-lista rel-historias">${lista.map(htmlEntradaHistoria).join('')}</ul>`;
}
