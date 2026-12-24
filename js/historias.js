// --- HISTÓRIAS (motor sem DOM): doentes com nome e decisões com consequências ---
// Em alguns turnos aparece um caso (data/doentes.js). O jogador decide durante o turno; o desfecho é sorteado e pode
// marcar outra cena para mais tarde. Sem decisão até ao fecho, aplica-se a opção por omissão.
// Os sorteios usam sorteioHistoria(), com semente própria gravada no jogo: não gastam aleatorio(), por isso a
// sequência da simulação é a mesma com e sem histórias.

function historiasVazio(semente = 1) {
    return {
        semente,
        marcada: null, // cena deste turno: { id, cena, minuto }
        ativa: null, // cena à espera de decisão: { id, cena }
        agenda: [], // cenas para turnos futuros: { id, cena, turno }
        vistas: {}, // turno em que cada história começou
        ultimaNova: -99, // turno da última história nova
        ultimaCrise: -99, // turno em que começou a última crise (data/crises.js)
        diario: [], // decisões tomadas, a mais recente primeiro
    };
}

// Número de 0 a 1 da sequência das histórias (mulberry32, como em js/rng.js)
function sorteioHistoria() {
    const h = state.historias;
    h.semente = (h.semente + 0x6d2b79f5) | 0;
    let t = Math.imul(h.semente ^ (h.semente >>> 15), 1 | h.semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function definicaoHistoria(id) {
    return HISTORIAS_DOENTES.find((x) => x.id === id) || CRISES.find((x) => x.id === id);
}

function ehCrise(id) {
    return CRISES.some((x) => x.id === id);
}

// Decisões já tomadas na crise em curso, da primeira para a última
function passosDaCrise(id) {
    const inicio = state.historias.vistas[id] ?? -99;
    return state.historias.diario.filter((e) => e.id === id && e.turno > inicio).reverse();
}

function cenaDaHistoria(ref) {
    return (ref && definicaoHistoria(ref.id)?.cenas[ref.cena]) || null;
}

// Nos cenários todos jogam o mesmo desafio: não há histórias
function historiasAtivas() {
    return !cenarioAtivo();
}

// Minuto do turno, em passos de 15, dentro da janela de HISTORIAS.janela
function sortearMinuto([min, max] = HISTORIAS.janela) {
    return min + Math.floor(sorteioHistoria() * ((max - min) / 15 + 1)) * 15;
}

function historiaNovaPossivel(def) {
    const vista = state.historias.vistas[def.id];
    if (vista !== undefined && state.turnCount - vista < HISTORIAS.repetirApos) return false;
    if (state.turnCount < (def.desde || 0)) return false;
    return !def.condicao || def.condicao(state);
}

function comecarHistoria(lista, janela) {
    const possiveis = lista.filter(historiaNovaPossivel);
    if (!possiveis.length) return false;
    const def = possiveis[Math.floor(sorteioHistoria() * possiveis.length)];
    state.historias.vistas[def.id] = state.turnCount;
    state.historias.marcada = { id: def.id, cena: 'inicio', minuto: sortearMinuto(janela) };
    return true;
}

// Uma crise de cada vez e raras: só depois da primeira semana e com intervalo entre elas
function comecarCrise() {
    const h = state.historias;
    if (state.turnCount < CRISE.primeiroTurno || state.turnCount - h.ultimaCrise < CRISE.intervalo) return false;
    if (sorteioHistoria() >= CRISE.probabilidade || !comecarHistoria(CRISES, CRISE.janela)) return false;
    h.ultimaCrise = state.turnCount;
    return true;
}

// Início do turno: continua uma história já começada ou, de vez em quando, começa outra. Uma cena por turno.
function marcarHistoriaDoTurno() {
    const h = state.historias;
    h.marcada = null;
    if (!historiasAtivas()) return;
    h.agenda = h.agenda.filter(cenaDaHistoria); // histórias retiradas de data/ depois de gravadas
    // As continuações de uma crise passam à frente das outras
    const chegou = (a) => a.turno <= state.turnCount;
    const crise = h.agenda.findIndex((a) => chegou(a) && ehCrise(a.id));
    const i = crise >= 0 ? crise : h.agenda.findIndex(chegou);
    if (i >= 0) {
        const [a] = h.agenda.splice(i, 1);
        h.marcada = { id: a.id, cena: a.cena, minuto: sortearMinuto(crise >= 0 ? CRISE.janela : HISTORIAS.janela) };
        return;
    }
    if (comecarCrise()) return;
    if (state.turnCount < HISTORIAS.primeiroTurno || state.turnCount - h.ultimaNova < HISTORIAS.intervalo) return;
    if (sorteioHistoria() >= HISTORIAS.probabilidade) return;
    if (comecarHistoria(HISTORIAS_DOENTES, HISTORIAS.janela)) h.ultimaNova = state.turnCount;
}

// Em cada passo: à hora marcada, a cena fica à espera de decisão
function processarHistorias() {
    const h = state.historias;
    if (!h.marcada || h.ativa || state.shiftMinutes < h.marcada.minuto) return;
    h.ativa = { id: h.marcada.id, cena: h.marcada.cena };
    h.marcada = null;
    if (!cenaDaHistoria(h.ativa)) {
        h.ativa = null;
        return;
    }
    const def = definicaoHistoria(h.ativa.id);
    if (ehCrise(def.id)) logConsole(`🚨 ${def.nome}: é preciso decidir.`, 'alert');
    else logConsole(`${def.emoji} ${def.nome}: há um caso à tua espera.`, 'warn');
}

const pesoDesfecho = (d) => (typeof d.peso === 'function' ? d.peso(state) : (d.peso ?? 1));

function sortearDesfecho(opcao) {
    if (opcao.desfechos.length === 1) return opcao.desfechos[0];
    let r = sorteioHistoria() * opcao.desfechos.reduce((t, d) => t + pesoDesfecho(d), 0);
    for (const d of opcao.desfechos) {
        r -= pesoDesfecho(d);
        if (r < 0) return d;
    }
    return opcao.desfechos[0];
}

// Decide a cena ativa. Devolve a entrada do diário ({ nome, opcao, texto, efeitos, continua... }) ou null.
function decidirHistoria(indice, automatico = false) {
    const h = state.historias;
    const cena = cenaDaHistoria(h.ativa);
    const opcao = cena?.opcoes[indice];
    if (!opcao) return null;
    const { id } = h.ativa;
    const def = definicaoHistoria(id);
    const desfecho = sortearDesfecho(opcao);
    const origem = `historia:${id}`;
    aplicarEfeitos(opcao.efeitos, origem);
    aplicarEfeitos(desfecho.efeitos, origem);
    h.ativa = null;
    if (desfecho.segue) agendarCena(id, desfecho.segue, automatico);
    const efeitos = [opcao.efeitos, desfecho.efeitos].filter(Boolean).map(descreverEfeitos);
    const entrada = {
        id,
        nome: def.nome,
        emoji: def.emoji,
        // O fecho já avançou turnCount quando decide por omissão
        turno: automatico ? state.turnCount : state.turnCount + 1,
        opcao: opcao.rotulo,
        texto: desfecho.texto,
        efeitos: efeitos.join(' · ') || 'sem efeitos',
        continua: !!desfecho.segue,
        automatico,
    };
    h.diario.unshift(entrada);
    h.diario.length = Math.min(h.diario.length, HISTORIAS.maxDiario);
    logConsole(`${def.emoji} ${def.nome}: ${opcao.rotulo}. ${desfecho.texto} (${entrada.efeitos})`, automatico ? 'warn' : 'success');
    return entrada;
}

// No fecho (automatico) turnCount já é o do turno seguinte
function agendarCena(id, segue, automatico = false) {
    const h = state.historias;
    if (!automatico && segue.minutos && state.shiftMinutes + segue.minutos < state.shiftDuration) {
        h.marcada = { id, cena: segue.cena, minuto: state.shiftMinutes + segue.minutos };
        return;
    }
    h.agenda.push({ id, cena: segue.cena, turno: state.turnCount + (segue.turnos || 1) - (automatico ? 1 : 0) });
}

// Fecho do turno (depois do gabinete, para os efeitos temporários durarem os turnos anunciados).
// Devolve as decisões deste turno, para o relatório.
function fecharHistoriasDoTurno() {
    const h = state.historias;
    h.marcada = null;
    if (h.ativa) {
        const opcoes = cenaDaHistoria(h.ativa)?.opcoes || [];
        const i = opcoes.findIndex((o) => o.omissao);
        if (opcoes.length) decidirHistoria(i < 0 ? opcoes.length - 1 : i, true);
        h.ativa = null;
    }
    return h.diario.filter((e) => e.turno === state.turnCount);
}

// Ao mudar de hospital os turnos recomeçam do zero: as histórias vistas passam a turnos negativos
function historiasJaVistas() {
    return Object.fromEntries(Object.entries(state.historias.vistas).map(([id, t]) => [id, t - state.turnCount]));
}

// O state é criado antes deste ficheiro carregar
if (!state.historias) state.historias = historiasVazio();
