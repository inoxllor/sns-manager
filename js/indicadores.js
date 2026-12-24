// --- INDICADORES E PREVISÕES (motor, sem DOM) ---
// state.historico guarda um registo por turno (os últimos INDICADORES.maxHistorico) para
// os gráficos e para a previsão da afluência do turno seguinte.

function registarIndicadores(r, liga) {
    const reg = {
        turno: state.turnCount,
        hora: r.horaInicio,
        chegadas: state.turno.chegadas || 0,
        altas: state.turno.altas,
        internados: state.turno.internados,
        criticosPerdidos: state.turno.criticosPerdidos,
        erros: state.turno.eventosAdversos,
        tempos: r.tempos,
        saidas: Object.fromEntries(Object.entries(state.turno.espera).map(([k, e]) => [k, e.saidas])),
        gargalo: r.analise.gargalo?.id ?? null,
        cenario: cenarioAtivo() ? state.cenario.id : null,
        receita: r.receitaTotal,
        custos: r.custosTotal,
        saldo: r.saldoTurno,
        tesouraria: state.budget,
        reputacao: Math.round(state.reputation),
        fadiga: r.fadigaFimTurno,
        posicao: liga.posicao,
        pontos: liga.pontos,
    };
    state.historico.push(reg);
    const excesso = state.historico.length - INDICADORES.maxHistorico;
    if (excesso > 0) state.historico.splice(0, excesso);
    return reg;
}

// Doentes esperados no próximo turno, com o intervalo onde caem ~95% dos turnos.
// Conta a hora do turno, a reputação atual e os modificadores de afluência que ainda estarão ativos.
// Cada passo traz round(média × U(0,5;1,5)): desvio padrão ≈ média × 0,29.
function preverAfluencia() {
    const inicio = horaInicioTurno();
    const fator = fatorReputacaoAfluencia() * modificador('afluencia') * fatorCalendario('afluencia');
    let esperado = 0;
    let variancia = 0;
    for (let passo = 0; passo < state.shiftDuration / 15; passo++) {
        const hora = (inicio + Math.floor((passo * 15) / 60)) % 24;
        const media = AFLUENCIA.mediaPorPasso * AFLUENCIA.porHora[hora] * fator;
        esperado += media;
        variancia += (media * 0.29) ** 2 + 1 / 12; // + arredondamento
    }
    const margem = 2 * Math.sqrt(variancia);
    return {
        esperado: Math.round(esperado),
        min: Math.max(0, Math.round(esperado - margem)),
        max: Math.round(esperado + margem),
        fatorReputacao: Math.round(fatorReputacaoAfluencia() * 100) / 100,
        fatorCalendario: Math.round(fatorCalendario('afluencia') * 100) / 100,
        fatorModificadores: Math.round(modificador('afluencia') * 100) / 100,
        turnoDeDia: inicio === AFLUENCIA.inicioTurnoDia,
    };
}

// Médias dos últimos n turnos do histórico (para a interface e para o simulador)
function mediaIndicadores(n = 14) {
    const h = state.historico.slice(-n);
    if (!h.length) return null;
    const media = (f) => Math.round(h.reduce((t, r) => t + f(r), 0) / h.length);
    return {
        turnos: h.length,
        chegadas: media((r) => r.chegadas),
        altas: media((r) => r.altas),
        saldo: media((r) => r.saldo),
        reputacao: media((r) => r.reputacao),
        fadiga: media((r) => r.fadiga),
        erros: Math.round((h.reduce((t, r) => t + r.erros, 0) / h.length) * 10) / 10,
        tLaranja: media((r) => r.tempos?.laranja ?? 0),
        tAmarelo: media((r) => r.tempos?.amarelo ?? 0),
    };
}
