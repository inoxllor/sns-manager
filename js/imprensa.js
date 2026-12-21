// --- IMPRENSA E REPUTAÇÃO PÚBLICA (sem DOM) ---
// No fecho de cada turno pode sair uma notícia sobre o hospital (NOTICIAS em data/imprensa.js), escolhida por
// regras fixas (não gasta aleatorio()). As más abrem uma conferência de imprensa: a resposta mexe na reputação,
// na confiança da tutela e na moral da equipa.

function imprensaVazia() {
    return { noticias: [], conferencia: null, ultimoTipo: {} };
}

function textoImprensa(modelo, dados) {
    return modelo
        .replace('{hospital}', state.hospitalName)
        .replace('{valor}', dados.valor ?? '')
        .replace('{nome}', dados.nome ?? '');
}

// Notícia do turno (a mais importante que não saiu há pouco tempo) ou null.
// ctx: { mortes, tempos, eficaz, liga, saidas: [nomes] }
function escolherNoticia(ctx) {
    const candidatas = [];
    if (ctx.mortes >= IMPRENSA.mortesNoticia) candidatas.push({ tipo: 'mortes', valor: ctx.mortes });
    if ((ctx.tempos.laranja ?? 0) > TEMPO_META.laranja * IMPRENSA.caosFator) candidatas.push({ tipo: 'caos', valor: ctx.tempos.laranja });
    if (ctx.saidas.length) candidatas.push({ tipo: 'saidas', nome: ctx.saidas[0] });
    if (ctx.liga?.fimDeMes?.posicao === 1) candidatas.push({ tipo: 'lider' });
    const dentroDaMeta = ['triagem', ...SALAS].every((k) => (ctx.tempos[k] ?? 0) <= TEMPO_META[k]);
    if (ctx.eficaz && dentroDaMeta) candidatas.push({ tipo: 'recorde' });
    const ultimo = state.imprensa.ultimoTipo;
    return candidatas.find((c) => (ultimo[c.tipo] ?? -Infinity) + IMPRENSA.intervaloTipo <= state.turnCount) || null;
}

function aplicarEfeitosImprensa(ef) {
    if (ef.reputacao) state.reputation = Math.max(0, Math.min(100, state.reputation + ef.reputacao));
    if (ef.confianca && state.tutela) state.tutela.confianca = Math.max(0, Math.min(100, state.tutela.confianca + ef.confianca));
    if (ef.moral) state.staff.forEach((p) => mudarMoral(p, ef.moral));
}

// Fecho do turno. Devolve { noticia, conferenciaExpirada }.
function processarImprensa(ctx) {
    if (!sistemaDesbloqueado('imprensa')) return { noticia: null, conferenciaExpirada: false, bloqueada: true };
    const im = state.imprensa;
    const r = { noticia: null, conferenciaExpirada: false };
    if (im.conferencia && state.turnCount >= im.conferencia.prazo) {
        aplicarEfeitosImprensa(SEM_COMENTARIOS);
        logConsole('📰 A direção não respondeu à imprensa: "o hospital recusou comentar".', 'warn');
        im.conferencia = null;
        r.conferenciaExpirada = true;
    }
    const escolhida = escolherNoticia(ctx);
    if (!escolhida) return r;
    const def = NOTICIAS[escolhida.tipo];
    const noticia = { turno: state.turnCount, tipo: escolhida.tipo, tom: def.tom, titulo: textoImprensa(def.titulo, escolhida) };
    im.noticias.unshift(noticia);
    if (im.noticias.length > IMPRENSA.maxNoticias) im.noticias.pop();
    im.ultimoTipo[escolhida.tipo] = state.turnCount;
    const ef = IMPRENSA.efeitos[def.tom];
    state.reputation = Math.max(0, Math.min(100, state.reputation + ef.reputacao));
    state.modificadores.push({ tipo: 'afluencia', valor: ef.afluencia, turnos: ef.turnos, origem: 'imprensa' });
    logConsole(`📰 ${noticia.titulo}`, def.tom === 'boa' ? 'success' : 'alert');
    if (def.pergunta && !im.conferencia) {
        im.conferencia = {
            tipo: escolhida.tipo,
            pergunta: textoImprensa(def.pergunta, escolhida),
            chegada: state.turnCount,
            prazo: state.turnCount + IMPRENSA.prazoConferencia,
        };
    }
    r.noticia = noticia;
    return r;
}

// Resposta do diretor na conferência de imprensa (índice em NOTICIAS[tipo].respostas)
function responderImprensa(indice) {
    if (!sistemaDesbloqueado('imprensa')) return { ok: false, motivo: 'bloqueado' };
    const c = state.imprensa.conferencia;
    if (!c) return { ok: false, motivo: 'sem_conferencia' };
    const resposta = NOTICIAS[c.tipo].respostas[indice];
    if (!resposta) return { ok: false, motivo: 'resposta' };
    aplicarEfeitosImprensa(resposta.efeitos);
    state.imprensa.conferencia = null;
    logConsole(`🎤 Conferência de imprensa: "${resposta.texto}"`, 'success');
    return { ok: true, efeitos: resposta.efeitos };
}
