// --- CENÁRIOS OFICIAIS (motor, sem DOM) ---
// Um cenário (data/cenarios.js) começa num jogo novo, dura CENARIOS[id].turnos turnos e acaba com
// uma pontuação. state.cenario guarda o progresso e os totais; os recordes vivem no browser
// (registarRecorde em js/persistencia.js), fora do jogo gravado.

function totaisCenarioVazios() {
    return { altas: 0, internados: 0, mortes: 0, erros: 0, baixas: 0, saldo: 0, atrasoLaranja: 0 };
}

// O desafio do dia (js/desafio-dia.js) é um cenário feito a partir da data
function definicaoCenario(id, data) {
    return id === 'dia' ? desafioDoDia(data) : CENARIOS[id];
}

// Começa um cenário: semente fixa e modificadores durante todo o cenário. Devolve false se não existir.
function iniciarCenario(id, data = null) {
    const c = definicaoCenario(id, data);
    if (!c) return false;
    definirSemente(c.semente);
    state.cenario = { id, data, jogados: 0, terminado: false, totais: totaisCenarioVazios(), pontuacao: null };
    for (const m of c.modificadores) state.modificadores.push({ ...m, turnos: c.turnos, origem: 'cenario' });
    logConsole(`${c.emoji} Cenário "${c.nome}": ${c.desc} Dura ${c.turnos} turnos.`, 'warn');
    return true;
}

function cenarioAtivo() {
    return state.cenario && !state.cenario.terminado ? definicaoCenario(state.cenario.id, state.cenario.data) : null;
}

// Em cada passo: surtos marcados para este turno e minuto do cenário
function processarCenario() {
    const c = cenarioAtivo();
    if (!c) return 0;
    let chegaram = 0;
    for (const s of c.surtos || []) {
        if (s.turno !== state.cenario.jogados + 1 || s.minuto !== state.shiftMinutes) continue;
        let fora = s.admissao || 0;
        for (const sala of ['reanima', 'laranja']) {
            const room = state.rooms[sala];
            const entram = Math.min(s[sala] || 0, room.max - room.current);
            room.current += entram;
            if (state.turno.entradas) state.turno.entradas[sala] += entram;
            fora += (s[sala] || 0) - entram;
        }
        state.flow.admissao += fora;
        const total = (s.reanima || 0) + (s.laranja || 0) + (s.admissao || 0);
        state.turno.chegadas = (state.turno.chegadas || 0) + total;
        chegaram += total;
        logConsole(s.texto, 'alert');
        mostrarToast(s.texto);
    }
    return chegaram;
}

// Pontuação final (CENARIO_PONTOS em js/config.js; pesos do cenário multiplicam as penalizações)
function pontuacaoCenario(totais, reputacao, pesos = {}) {
    const p = CENARIO_PONTOS;
    const parcelas = {
        altas: totais.altas * p.porAlta,
        internados: totais.internados * p.porInternamento,
        reputacao: Math.round(reputacao) * p.porReputacao,
        saldo: Math.round(totais.saldo / p.eurosPorPonto),
        mortes: -totais.mortes * p.porMorte,
        erros: -totais.erros * p.porErro * (pesos.erros || 1),
        baixas: -totais.baixas * p.porBaixa,
        atraso: -Math.round((totais.atrasoLaranja / p.minutosAtrasoPorPonto) * (pesos.atraso || 1)),
    };
    const total = Math.max(
        0,
        Object.values(parcelas).reduce((a, b) => a + b, 0),
    );
    return { total, parcelas };
}

// No fecho de cada turno (depois do relatório): soma os totais e, no último turno, fecha o cenário.
// Devolve { id, nome, jogados, turnos, terminado, pontuacao } ou null sem cenário ativo.
function avancarCenario(r) {
    const c = cenarioAtivo();
    if (!c) return null;
    const t = state.cenario.totais;
    const ind = r.indicadores;
    t.altas += ind.altas;
    t.internados += ind.internados;
    t.mortes += ind.criticosPerdidos;
    t.erros += ind.erros;
    t.baixas += r.baixasNovas;
    t.saldo += r.saldoTurno;
    t.atrasoLaranja += Math.max(0, (r.tempos.laranja ?? 0) - TEMPO_META.laranja);
    state.cenario.jogados++;
    if (state.cenario.jogados >= c.turnos) {
        state.cenario.terminado = true;
        state.cenario.pontuacao = pontuacaoCenario(t, state.reputation, c.pesos);
        logConsole(`🏁 Cenário "${c.nome}" concluído: ${state.cenario.pontuacao.total} pontos.`, 'success');
    }
    return {
        id: state.cenario.id,
        nome: c.nome,
        emoji: c.emoji,
        jogados: state.cenario.jogados,
        turnos: c.turnos,
        terminado: state.cenario.terminado,
        pontuacao: state.cenario.pontuacao,
    };
}
