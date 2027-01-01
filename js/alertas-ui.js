// --- ALERTAS NO ECRÃ: lista com ações, contadores e notificação dos que são novos (motor em js/alertas.js) ---
const NOME_GRAVIDADE = { critico: 'Crítico', grave: 'Grave', aviso: 'Aviso' };

function executarAcaoAlerta(acao) {
    if (acao.tipo === 'sala') {
        switchTab('tactical');
        selecionarZona(acao.alvo);
    } else if (acao.tipo === 'ficha') abrirFicha(acao.alvo);
    else if (acao.tipo === 'escala') switchTab('lideranca');
    else if (acao.tipo === 'mercado') switchTab('mercado');
    else if (acao.tipo === 'farmacia') reabastecerFarmacia();
}

function criarAlerta(id) {
    const li = document.createElement('li');
    li.dataset.id = id;
    li.innerHTML =
        '<div class="alerta-texto"><span class="alerta-nivel"></span> <strong></strong><p></p></div><div class="alerta-acoes"></div>';
    return li;
}

// Atualiza cada alerta no seu lugar em vez de refazer a lista: os números mudam a cada passo e um
// botão refeito a meio de um clique, ou com o foco do teclado, perdia-se.
function renderizarAlertas(alertas) {
    const lista = document.getElementById('ops-alertas');
    const existentes = new Map([...lista.children].map((li) => [li.dataset.id, li]));
    alertas.forEach((a, i) => {
        const li = existentes.get(a.id) || criarAlerta(a.id);
        existentes.delete(a.id);
        li.className = `alerta alerta-${a.gravidade}`;
        const escrever = (sel, txt) => {
            const el = li.querySelector(sel);
            if (el.textContent !== txt) el.textContent = txt;
        };
        escrever('.alerta-nivel', NOME_GRAVIDADE[a.gravidade]);
        escrever('strong', a.titulo);
        escrever('p', a.detalhe);
        const chave = JSON.stringify(a.acoes);
        if (li.dataset.acoes !== chave) {
            li.dataset.acoes = chave;
            li.querySelector('.alerta-acoes').replaceChildren(
                ...a.acoes.map((acao) => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'btn-secondary btn-mini';
                    b.textContent = acao.rotulo;
                    b.setAttribute('aria-label', `${acao.rotulo}: ${a.titulo}`);
                    b.onclick = () => executarAcaoAlerta(acao);
                    return b;
                }),
            );
        }
        if (lista.children[i] !== li) lista.insertBefore(li, lista.children[i] || null);
    });
    existentes.forEach((li) => {
        li.remove();
    });
    if (!alertas.length) lista.innerHTML = '<li class="alert-ok">Operações estáveis</li>';

    const graves = alertas.filter((a) => a.gravidade !== 'aviso').length;
    for (const [id, n] of [
        ['ops-alertas-n', alertas.length],
        ['vista-alertas-n', alertas.length],
        ['nav-alertas-n', graves],
    ]) {
        const el = document.getElementById(id);
        if (!el) continue;
        setTxt(id, n);
        el.classList.toggle('has-alerts', n > 0);
        if (id !== 'ops-alertas-n') el.hidden = n === 0;
    }
}

// Alertas graves ao lado do gargalo, à vista em qualquer ecrã. O sector que a barra já explica não se repete.
// Os botões atualizam-se no lugar, pela mesma razão da lista.
function renderizarAlertasTopo(alertas) {
    const caixa = document.getElementById('alertas-topo');
    if (!caixa) return;
    const naBarra = `sector:${gargaloDominante().sectorId}`;
    const graves = alertas.filter((a) => a.gravidade !== 'aviso' && a.id !== naBarra);
    const itens = graves.slice(0, ALERTAS.maxTopo).map((a) => ({ id: a.id, texto: a.titulo, acao: () => executarAcaoAlerta(a.acoes[0]) }));
    const resto = graves.length - itens.length;
    if (resto > 0) itens.push({ id: 'resto', texto: `+${resto}`, nome: `Ver mais ${resto} alerta(s) grave(s)`, acao: verTodosAlertas });
    const existentes = new Map([...caixa.children].map((b) => [b.dataset.id, b]));
    itens.forEach((item, i) => {
        let b = existentes.get(item.id);
        existentes.delete(item.id);
        if (!b) {
            b = document.createElement('button');
            b.type = 'button';
            b.className = 'alerta-topo';
            b.dataset.id = item.id;
        }
        if (b.textContent !== item.texto) b.textContent = item.texto;
        if (item.nome) b.setAttribute('aria-label', item.nome);
        b.onclick = item.acao;
        if (caixa.children[i] !== b) caixa.insertBefore(b, caixa.children[i] || null);
    });
    existentes.forEach((b) => {
        b.remove();
    });
    caixa.hidden = !itens.length;
}

function verTodosAlertas() {
    switchTab('simulacao');
    mudarVistaUrgencia('resumo');
    document.querySelector('.alertas-card').scrollIntoView({ block: 'center' });
}

// Chamado em cada passo do turno: só fala dos alertas novos ou que pioraram. Os críticos aparecem
// também como notificação, com o botão da ação. jaAvisado = sector que a pausa inteligente já explicou.
function notificarAlertasNovos(alertas, jaAvisado = null) {
    alertasPorNotificar(alertas).forEach((a) => {
        if (a.gravidade === 'aviso' || a.id === `sector:${jaAvisado}`) return;
        if (a.gravidade === 'critico') tocarAlarme(); // js/som.js
        logConsole(`${a.gravidade === 'critico' ? '🚨' : '⚠️'} ${a.titulo}. ${a.detalhe}`, a.gravidade === 'critico' ? 'alert' : 'warn');
        if (a.gravidade === 'critico') mostrarToast(`🚨 ${a.titulo}`, a.acoes[0]);
    });
}

// Barra Gargalo: abre logo a sala que está a limitar a urgência
function abrirGargalo() {
    switchTab('tactical');
    const g = gargaloDominante();
    if (g.carga > 0) selecionarZona(g.sectorId);
}
