// --- TUTELA: OBJETIVOS POR ÉPOCA (sem DOM) ---
// O conselho de administração fixa metas para cada época de TUTELA.turnosPorEpoca turnos (objetivos em
// data/tutela.js). No fim da época conta-se o que foi cumprido: prémio e confiança, ou perda de confiança e,
// abaixo do limite, despedimento do diretor.

function tutelaVazia() {
    return {
        epoca: 1,
        turnoNaEpoca: 0,
        confianca: TUTELA.confiancaInicial,
        exigencia: 0,
        acumulado: acumuladoEpocaVazio(),
        historico: [],
        despedido: false,
    };
}
function acumuladoEpocaVazio() {
    return { turnos: 0, saldo: 0, mortes: 0, laranjaSoma: 0, laranjaN: 0, posicoes: [] };
}

// Metas da época atual: as da dimensão do hospital, apertadas pela exigência
function metasTutela() {
    const h = hospitalPorId(state.hospitalId);
    const base = TUTELA.metas[h?.dimensao] || TUTELA.metas.medio;
    const n = state.tutela.exigencia;
    return {
        ...base,
        saldo: base.saldo + n * TUTELA.exigencia.saldo,
        mortes: Math.round(base.mortes * TUTELA.exigencia.mortes ** n * 100) / 100,
        laranja: base.laranja - n * TUTELA.exigencia.laranja,
        liga: Math.max(1, base.liga - n * TUTELA.exigencia.liga),
    };
}

// Valor atual de cada objetivo (null se ainda não há dados, ex.: liga antes do primeiro mês fechar)
function valoresTutela() {
    const a = state.tutela.acumulado;
    const posicoes = a.posicoes.length ? a.posicoes : a.turnos ? [posicaoJogador()] : [];
    return {
        saldo: a.saldo,
        mortes: a.turnos ? Math.round((a.mortes / a.turnos) * 100) / 100 : 0,
        laranja: a.laranjaN ? Math.round(a.laranjaSoma / a.laranjaN) : null,
        liga: posicoes.length ? Math.round((posicoes.reduce((t, p) => t + p, 0) / posicoes.length) * 10) / 10 : null,
        reputacao: Math.round(state.reputation),
    };
}

// Estado de cada objetivo: [{ id, nome, meta, valor, cumprido }] (sem dados conta como cumprido)
function objetivosTutela() {
    const metas = metasTutela();
    const valores = valoresTutela();
    return OBJETIVOS_TUTELA.map((o) => {
        const valor = valores[o.id];
        const meta = metas[o.id];
        const cumprido = valor === null || (o.sentido === 'min' ? valor <= meta : valor >= meta);
        return { ...o, meta, valor, cumprido };
    });
}

// Fecho do turno (depois da liga). ctx: { saldo, mortes, tempoLaranja, fimDeMes }.
// Devolve { epoca, turnoNaEpoca, fimDeEpoca: null | { cumpridos, total, premio, confianca, despedido, mensagem } }.
function processarTutela(ctx) {
    const t = state.tutela;
    const a = t.acumulado;
    a.turnos++;
    a.saldo += ctx.saldo;
    a.mortes += ctx.mortes;
    if (typeof ctx.tempoLaranja === 'number') {
        a.laranjaSoma += ctx.tempoLaranja;
        a.laranjaN++;
    }
    if (ctx.fimDeMes) a.posicoes.push(ctx.fimDeMes.posicao);
    t.turnoNaEpoca++;
    const r = { epoca: t.epoca, turnoNaEpoca: t.turnoNaEpoca, fimDeEpoca: null };
    if (t.turnoNaEpoca >= TUTELA.turnosPorEpoca) r.fimDeEpoca = fecharEpoca();
    return r;
}

function fecharEpoca() {
    const t = state.tutela;
    const objetivos = objetivosTutela();
    const cumpridos = objetivos.filter((o) => o.cumprido).length;
    const total = objetivos.length;
    const todos = cumpridos === total;
    const delta = cumpridos * TUTELA.porCumprido + (total - cumpridos) * TUTELA.porFalhado + (todos ? TUTELA.bonusTodos : 0);
    t.confianca = Math.max(0, Math.min(100, t.confianca + delta));
    const premio = cumpridos * TUTELA.premioPorObjetivo;
    state.budget += premio;
    if (todos) state.reputation = Math.min(100, state.reputation + TUTELA.reputacaoTodos);
    const despedido = t.confianca < TUTELA.limiteDespedimento;
    const mensagem = despedido
        ? MENSAGENS_TUTELA.despedido
        : todos
          ? MENSAGENS_TUTELA.todos
          : cumpridos * 2 >= total
            ? MENSAGENS_TUTELA.maioria
            : MENSAGENS_TUTELA.minoria;
    const resultado = {
        epoca: t.epoca,
        cumpridos,
        total,
        premio,
        confianca: t.confianca,
        variacaoConfianca: delta,
        despedido,
        mensagem,
        objetivos: objetivos.map(({ id, nome, emoji, meta, valor, cumprido, unidade, sentido }) => ({
            id,
            nome,
            emoji,
            meta,
            valor,
            cumprido,
            unidade,
            sentido,
        })),
    };
    t.historico.push(resultado);
    if (t.historico.length > 10) t.historico.shift();
    if (todos) t.exigencia = Math.min(TUTELA.exigencia.max, t.exigencia + 1);
    t.despedido = despedido;
    t.epoca++;
    t.turnoNaEpoca = 0;
    t.acumulado = acumuladoEpocaVazio();
    logConsole(
        `🏛️ Fim da época ${resultado.epoca}: ${cumpridos} de ${total} objetivos cumpridos (prémio €${premio.toLocaleString('pt-PT')}). Confiança da tutela ${t.confianca}%.`,
        todos ? 'success' : despedido ? 'alert' : 'warn',
    );
    if (despedido) logConsole(`🚫 ${MENSAGENS_TUTELA.despedido}`, 'alert');
    return resultado;
}

// Tutela do jogo novo (o state é criado antes deste ficheiro carregar)
if (!state.tutela) state.tutela = tutelaVazia();
