// --- LIGA SNS DINÂMICA (motor, sem DOM) ---
// Todos os hospitais pontuam com a mesma fórmula em cada turno. A tabela fecha a cada
// LIGA.turnosPorMes turnos: os primeiros ganham financiamento extra e os últimos perdem,
// através de um modificador de receita (js/gabinete.js modificador('receita')).

// Doentes atraídos pela reputação (multiplica a afluência)
function fatorReputacaoAfluencia(rep = state.reputation) {
    const r = AFLUENCIA.reputacao;
    return Math.min(r.max, Math.max(r.min, 1 + (rep - r.centro) * r.porPonto));
}

// Pontos de um turno: reputação/10 + bónus de turno eficaz − críticos perdidos
function pontosTurno(rep, eficaz, criticosPerdidos = 0) {
    return Math.round(rep / 10) + (eficaz ? LIGA.pontosEficaz : 0) - criticosPerdidos * LIGA.penalCritico;
}

// O turno do jogador é eficaz com boa reputação, sem críticos perdidos e Laranja dentro da meta
function turnoEficaz(rep, criticosPerdidos, tempoLaranja) {
    return rep >= LIGA.repEficaz && criticosPerdidos === 0 && (tempoLaranja ?? 0) <= TEMPO_META.laranja;
}

// Tabela ordenada por pontos (empate: mais turnos eficazes, depois reputação)
function classificacaoLiga() {
    return [...state.league].sort((a, b) => b.pts - a.pts || b.v - a.v || b.rep - a.rep);
}

function posicaoJogador() {
    return classificacaoLiga().findIndex((h) => h.isPlayer) + 1;
}

// Cada rival oscila à volta da sua reputação típica e pontua como o jogador
function atualizarRivais() {
    for (const h of state.league) {
        if (h.isPlayer || !h.perfil) continue;
        const p = h.perfil;
        const rep = h.rep + (p.rep - h.rep) * 0.3 + (aleatorio() - 0.5) * 2 * p.variacao;
        h.rep = Math.round(Math.min(100, Math.max(40, rep)));
        const eficaz = h.rep >= LIGA.repEficaz && aleatorio() < p.eficacia;
        h.turns++;
        if (eficaz) h.v++;
        h.pts += pontosTurno(h.rep, eficaz);
    }
}

// Fecho do mês: prémio ou castigo na receita do mês seguinte e tabela a zeros
function fecharMesLiga() {
    const tabela = classificacaoLiga();
    const posicao = tabela.findIndex((h) => h.isPlayer) + 1;
    const total = tabela.length;
    let receita = 1;
    if (posicao <= LIGA.premio.lugares) receita = LIGA.premio.receita;
    else if (posicao > total - LIGA.castigo.lugares) receita = LIGA.castigo.receita;
    if (receita !== 1) {
        state.modificadores.push({ tipo: 'receita', valor: receita, turnos: LIGA.turnosPorMes, origem: 'liga' });
    }
    const resultado = { mes: state.liga.mes, posicao, total, receita, vencedor: tabela[0].name };
    state.liga.resultados.push(resultado);
    if (state.liga.resultados.length > 12) state.liga.resultados.shift();
    for (const h of state.league) {
        h.turns = 0;
        h.v = 0;
        h.pts = 0;
    }
    state.liga.mes++;
    state.liga.turnoNoMes = 0;
    return resultado;
}

// No fecho de cada turno (depois das contas e antes do gabinete). Devolve o resumo do turno na liga.
function processarLiga(ctx) {
    const jogador = state.league.find((h) => h.isPlayer);
    const eficaz = turnoEficaz(ctx.rep, ctx.criticosPerdidos, ctx.tempoLaranja);
    const pontos = pontosTurno(ctx.rep, eficaz, ctx.criticosPerdidos);
    if (jogador) {
        jogador.turns++;
        jogador.rep = Math.round(ctx.rep);
        jogador.pts += pontos;
        if (eficaz) jogador.v++;
    }
    atualizarRivais();
    state.liga.turnoNoMes++;
    const posicao = posicaoJogador();
    const fimDeMes = state.liga.turnoNoMes >= LIGA.turnosPorMes ? fecharMesLiga() : null;
    return { pontos, eficaz, posicao, fimDeMes };
}
