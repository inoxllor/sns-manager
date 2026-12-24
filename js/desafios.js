// --- OBJETIVOS DE TURNO, DESAFIOS E RECONHECIMENTO (motor sem DOM) ---
// Curto prazo: em cada turno o jogador escolhe um de três objetivos. Médio prazo: desafios por turnos seguidos.
// Os dois dão pontos de reconhecimento ao hospital; os níveis abrem desafios novos e dão confiança da tutela.
// Não dá dinheiro nem reputação e não usa aleatorio(). Os objetivos da época continuam em js/tutela.js.

function desafiosVazio() {
    return { turno: -1, propostas: [], escolha: null, pontos: 0, nivel: 0, sequencias: {}, etapas: {}, ultimo: null };
}

// Meta de um objetivo: 10% (ou o passo fixo) melhor do que o habitual à mesma hora, dentro dos limites
function metaDoObjetivo(id, comparaveis) {
    const n = DESAFIOS.metas[id];
    const valorDe = (r) =>
        ({
            laranja: tempoFiavel(r, 'laranja'),
            escoamento: r.chegadas ? ((r.altas + r.internados) / r.chegadas) * 100 : null,
            saldo: r.saldo,
            erros: r.erros,
            fadiga: r.fadiga,
        })[id];
    const habitual = mediaDe(comparaveis, valorDe);
    if (habitual === null) return n.inicial;
    const alvo = Math.round((habitual * n.fator + n.passo) / n.arredondar) * n.arredondar;
    return Math.min(n.max, Math.max(n.min, alvo));
}

// Três propostas para o próximo turno. Só se geram uma vez por turno e são iguais para o mesmo histórico.
function objetivosDoTurno() {
    const d = state.desafios;
    if (d.turno === state.turnCount && d.propostas.length) return d.propostas;
    if (state.shiftRunning) return []; // jogo antigo carregado a meio do turno: começa no próximo
    const hora = horaInicioTurno();
    const cenario = cenarioAtivo() ? state.cenario.id : null;
    const comparaveis = state.historico
        .filter((r) => r.hora === hora && (r.cenario || null) === cenario)
        .slice(-RELATORIO.comparaveisMaximo);
    // O dia e a noite alternam: roda a cada dois turnos para ambos verem os três
    const rotativo = OBJETIVOS_ROTATIVOS[Math.floor(state.turnCount / 2) % OBJETIVOS_ROTATIVOS.length];
    d.turno = state.turnCount;
    d.escolha = null;
    d.propostas = [...OBJETIVOS_FIXOS, rotativo].map((id) => ({ id, meta: metaDoObjetivo(id, comparaveis) }));
    return d.propostas;
}

// O objetivo que conta: o escolhido ou, sem escolha, o primeiro (que nesse caso não penaliza)
function objetivoAtivo() {
    const propostas = objetivosDoTurno();
    return propostas.find((p) => p.id === state.desafios.escolha) || propostas[0] || null;
}

function escolherObjetivoTurno(id) {
    if (state.shiftRunning) return { ok: false, motivo: 'turno_a_decorrer' };
    if (!objetivosDoTurno().some((p) => p.id === id)) return { ok: false, motivo: 'sem_proposta' };
    state.desafios.escolha = id;
    return { ok: true };
}

const objetivoCumprido = (id, meta, valor) =>
    valor === null ? null : OBJETIVOS_TURNO[id].sentido === 'min' ? valor <= meta : valor >= meta;

// Valor do objetivo com o turno a meio, só para os que se conseguem medir antes do fecho
function valorAoVivo(id) {
    if (!state.shiftRunning) return null;
    if (id === 'laranja') return tempoMedio('laranja');
    if (id === 'erros') return state.turno.eventosAdversos;
    if (id === 'escoamento' && state.turno.chegadas)
        return Math.round(((state.turno.altas + state.turno.internados) / state.turno.chegadas) * 100);
    if (id === 'fadiga' && state.staff.length) return Math.round(state.staff.reduce((t, p) => t + p.fatigue, 0) / state.staff.length);
    return null;
}

// Procura fora do que o diretor podia prever: um objetivo falhado ou uma sequência quebrada não contam
function turnoExcecional() {
    const t = state.turno;
    return (typeof t.previsaoMax === 'number' && t.chegadas > t.previsaoMax) || (t.externos || 0) >= DESAFIOS.acidentesExcecional;
}

function contextoDesafios(r) {
    const t = state.turno;
    return {
        mortes: t.criticosPerdidos,
        erros: t.eventosAdversos,
        tempoLaranja: r.tempos.laranja,
        saldo: r.saldoTurno,
        chegadas: t.chegadas,
        atendidos: t.altas + t.internados,
        fadiga: r.fadigaFimTurno,
        eficaz: r.liga.eficaz,
        semFarmacia: t.medidas.semFarmacia > 0,
    };
}

const desafiosDisponiveis = () => DESAFIOS_HOSPITAL.filter((x) => x.desde <= state.desafios.nivel);

// Fecho do turno. Devolve { objetivo, etapas, quebradas, pontos, nivelNovo, excecional } para o relatório.
function processarDesafios(r) {
    const d = state.desafios;
    const ctx = contextoDesafios(r);
    const excecional = turnoExcecional();
    let pontos = 0;

    // Propostas feitas para o turno que acabou (fecharTurno já avançou turnCount)
    let objetivo = null;
    const ativo = d.turno === state.turnCount - 1 ? d.propostas.find((p) => p.id === d.escolha) || d.propostas[0] : null;
    if (ativo) {
        const valor = OBJETIVOS_TURNO[ativo.id].valor(ctx);
        const cumprido = objetivoCumprido(ativo.id, ativo.meta, valor);
        const escolhido = d.escolha === ativo.id;
        const anulado = cumprido === null || (!cumprido && excecional);
        const ganho = cumprido ? DESAFIOS.pontosObjetivo : !anulado && escolhido ? DESAFIOS.pontosFalhado : 0;
        pontos += ganho;
        objetivo = { ...ativo, valor, cumprido, escolhido, anulado, pontos: ganho };
    }

    const etapas = [];
    const quebradas = [];
    for (const x of desafiosDisponiveis()) {
        const ok = x.cumpre(ctx);
        const antes = d.sequencias[x.id] || 0;
        if (ok === null || (!ok && excecional)) continue;
        d.sequencias[x.id] = ok ? antes + 1 : 0;
        if (!ok && antes > 1) quebradas.push({ id: x.id, turnos: antes });
        const etapa = d.etapas[x.id] || 0;
        if (ok && etapa < x.etapas.length && d.sequencias[x.id] >= x.etapas[etapa]) {
            d.etapas[x.id] = etapa + 1;
            pontos += DESAFIOS.pontosEtapa[etapa];
            etapas.push({ id: x.id, etapa });
        }
    }

    // Um nível alcançado não se perde: os pontos nunca descem abaixo dele
    d.pontos = Math.max(NIVEIS_RECONHECIMENTO[d.nivel].pontos, d.pontos + pontos);
    let nivelNovo = null;
    while (d.nivel + 1 < NIVEIS_RECONHECIMENTO.length && d.pontos >= NIVEIS_RECONHECIMENTO[d.nivel + 1].pontos) {
        d.nivel++;
        nivelNovo = d.nivel;
        state.tutela.confianca = Math.min(100, state.tutela.confianca + DESAFIOS.confiancaPorNivel);
        logConsole(
            `${NIVEIS_RECONHECIMENTO[d.nivel].emoji} Reconhecimento do hospital: ${NIVEIS_RECONHECIMENTO[d.nivel].nome}.`,
            'success',
        );
    }
    for (const e of etapas) {
        const x = DESAFIOS_HOSPITAL.find((y) => y.id === e.id);
        logConsole(`🎖️ Desafio "${x.nome}" ${NOME_ETAPA[e.etapa]}: ${x.etapas[e.etapa]} turnos seguidos.`, 'success');
    }
    d.ultimo = { objetivo, etapas, quebradas, pontos, nivelNovo, excecional };
    objetivosDoTurno(); // propostas do turno seguinte
    return d.ultimo;
}

// O state é criado antes deste ficheiro carregar
if (!state.desafios) state.desafios = desafiosVazio();
