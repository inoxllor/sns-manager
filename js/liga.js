// --- LIGA SNS DINÂMICA (motor, sem DOM) ---
// Todos os hospitais pontuam com a mesma fórmula em cada turno. A tabela fecha a cada
// LIGA.turnosPorMes turnos: os primeiros ganham financiamento extra e os últimos perdem,
// através de um modificador de receita (js/gabinete.js modificador('receita')).

// Hospital de HOSPITAIS_SNS pelo id (ou undefined)
function hospitalPorId(id) {
    return HOSPITAIS_SNS.find((h) => h.id === id);
}

// Tabela inicial: o jogador e um rival por cada perfil de LIGA.escadaRivais, escolhidos
// na mesma região pela dimensão mais parecida; se a região não chegar, completa com os
// mais parecidos das regiões vizinhas (REGIOES_VIZINHAS). Os maiores ficam com os perfis mais fortes.
// Determinístico (não gasta aleatorio()), para a mesma escolha dar sempre a mesma liga.
function montarLiga(idJogador, nomeDiretor = state.directorName) {
    const jogador = hospitalPorId(idJogador) || hospitalPorId(HOSPITAL_INICIAL);
    const ordem = (h) => LIGA.dimensoes.indexOf(h.dimensao);
    const vizinhas = REGIOES_VIZINHAS[jogador.regiao] || [];
    // 0 = mesma região, 1.. = vizinhas pela ordem da lista, depois as restantes
    const fora = (h) => (h.regiao === jogador.regiao ? 0 : vizinhas.includes(h.regiao) ? 1 + vizinhas.indexOf(h.regiao) : 99);
    const distancia = (h) => Math.abs(ordem(h) - ordem(jogador));
    const rivais = HOSPITAIS_SNS.map((h, i) => ({ h, i }))
        .filter(({ h }) => h.id !== jogador.id)
        .sort((a, b) => fora(a.h) - fora(b.h) || distancia(a.h) - distancia(b.h) || a.i - b.i)
        .slice(0, LIGA.escadaRivais.length)
        .sort((a, b) => ordem(a.h) - ordem(b.h) || a.i - b.i)
        .map(({ h }, n) => {
            const perfil = { ...LIGA.escadaRivais[n] };
            const diretor = DIRETORES_RIVAIS[n % DIRETORES_RIVAIS.length];
            return { id: h.id, name: h.nome, director: diretor, turns: 0, v: 0, rep: perfil.rep, pts: 0, perfil };
        });
    const linhaJogador = { id: jogador.id, name: jogador.nome, director: nomeDiretor, turns: 0, v: 0, rep: 100, pts: 0, isPlayer: true };
    return [linhaJogador, ...rivais];
}

// Novo jogo: muda o hospital do jogador e recomeça a liga com os rivais da região dele
function escolherHospital(id) {
    const h = hospitalPorId(id) || hospitalPorId(HOSPITAL_INICIAL);
    state.hospitalId = h.id;
    state.hospitalName = h.nome;
    state.league = montarLiga(h.id);
    state.liga = { mes: 1, turnoNoMes: 0, resultados: [] };
    state.rede = criarRede(h.id); // js/rede.js
    return h;
}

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

// Liga do hospital por omissão (o state é criado antes deste ficheiro carregar)
if (state.league.length === 0) state.league = montarLiga(state.hospitalId);
