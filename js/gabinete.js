// --- GABINETE DO DIRETOR (sem DOM) ---
// Assuntos que chegam entre turnos (data/assuntos.js), decisões do jogador e
// modificadores temporários que o resto do motor lê com modificador().

// Produto dos modificadores ativos de um tipo (1 = sem efeito). Sem sector: só os globais e os desse tipo sem sector.
function modificador(tipo, sectorId) {
    return (state.modificadores || [])
        .filter((m) => m.tipo === tipo && (!m.sector || m.sector === sectorId))
        .reduce((f, m) => f * m.valor, 1);
}

// No fecho de cada turno: cada modificador perde um turno; os que chegam a zero acabam
function avancarModificadores() {
    state.modificadores = state.modificadores.filter((m) => {
        m.turnos--;
        return m.turnos > 0;
    });
}

function definicaoAssunto(id) {
    return ASSUNTOS.find((a) => a.id === id);
}

function aplicarEfeitos(efeitos, origem) {
    if (!efeitos) return;
    if (efeitos.budget) state.budget += efeitos.budget;
    if (efeitos.reputation) state.reputation = Math.min(100, Math.max(0, state.reputation + efeitos.reputation));
    if (efeitos.confianca && state.tutela) state.tutela.confianca = Math.min(100, Math.max(0, state.tutela.confianca + efeitos.confianca));
    if (efeitos.moral) state.staff.forEach((p) => mudarMoral(p, efeitos.moral));
    if (typeof efeitos.farmacia === 'number') state.upgrades.pharmaStock = efeitos.farmacia;
    for (const m of efeitos.modificadores || []) {
        state.modificadores.push({ ...m, origem });
    }
}

// Título do que deu origem a um efeito temporário, para o ecrã ('' se não se souber)
function nomeOrigem(origem) {
    if (origem === 'liga') return 'Resultado do mês na Liga SNS';
    if (origem === 'imprensa') return 'Notícia na imprensa';
    if (origem === 'cenario') return `Cenário: ${(state.cenario && definicaoCenario(state.cenario.id, state.cenario.data)?.nome) || ''}`;
    if (origem?.startsWith('rede:')) return nomeVizinho(origem.slice(5));
    if (origem?.startsWith('historia:')) return definicaoHistoria(origem.slice(9))?.nome || '';
    return definicaoAssunto(origem)?.titulo || '';
}

const NOME_MODIFICADOR = {
    afluencia: 'afluência',
    ritmo: 'ritmo',
    fadiga: 'fadiga',
    salarios: 'salários',
    receita: 'receita SNS',
    internamento: 'camas de internamento',
};

// Texto curto dos efeitos de uma opção, para o ecrã (ex.: "−€25 000 · ritmo Verde +30% (3 turnos)")
function descreverEfeitos(efeitos) {
    const partes = [];
    if (efeitos.budget) partes.push(`${efeitos.budget > 0 ? '+' : '−'}€${Math.abs(efeitos.budget).toLocaleString('pt-PT')}`);
    if (efeitos.reputation) partes.push(`reputação ${efeitos.reputation > 0 ? '+' : '−'}${Math.abs(efeitos.reputation)}`);
    if (efeitos.confianca) partes.push(`confiança da tutela ${efeitos.confianca > 0 ? '+' : '−'}${Math.abs(efeitos.confianca)}`);
    if (efeitos.moral) partes.push(`moral da equipa ${efeitos.moral > 0 ? '+' : '−'}${Math.abs(efeitos.moral)}`);
    if (typeof efeitos.farmacia === 'number') partes.push(`farmácia a ${efeitos.farmacia}%`);
    for (const m of efeitos.modificadores || []) {
        const pct = Math.round((m.valor - 1) * 100);
        const sector = m.sector ? ` ${NOME_SECTOR_CURTO[m.sector] || m.sector}` : '';
        partes.push(
            `${NOME_MODIFICADOR[m.tipo] || m.tipo}${sector} ${pct > 0 ? '+' : '−'}${Math.abs(pct)}% (${m.turnos} turno${m.turnos > 1 ? 's' : ''})`,
        );
    }
    return partes.length ? partes.join(' · ') : 'sem efeitos';
}

function registarDecisao(def, opcao, automatico) {
    state.gabinete.historico.unshift({
        id: def.id,
        turno: state.turnCount,
        titulo: def.titulo,
        opcao: opcao.rotulo,
        efeitos: descreverEfeitos(opcao.efeitos),
        automatico,
    });
    state.gabinete.historico.length = Math.min(state.gabinete.historico.length, GABINETE.maxHistorico);
}

// Decisão do jogador. Devolve true se o assunto existia e a opção é válida.
function decidirAssunto(uid, indiceOpcao) {
    const idx = state.gabinete.caixa.findIndex((a) => a.uid === uid);
    if (idx === -1) return false;
    const def = definicaoAssunto(state.gabinete.caixa[idx].id);
    const opcao = def?.opcoes[indiceOpcao];
    if (!opcao) return false;
    state.gabinete.caixa.splice(idx, 1);
    aplicarEfeitos(opcao.efeitos, def.id);
    registarDecisao(def, opcao, false);
    logConsole(`🏛️ Gabinete: ${def.titulo} → ${opcao.rotulo} (${descreverEfeitos(opcao.efeitos)}).`, 'success');
    return true;
}

// Assuntos com o prazo esgotado: aplica-se a opção por omissão. Devolve quantos expiraram.
function expirarAssuntos() {
    const expirados = state.gabinete.caixa.filter((a) => a.prazo <= state.turnCount);
    state.gabinete.caixa = state.gabinete.caixa.filter((a) => a.prazo > state.turnCount);
    for (const a of expirados) {
        const def = definicaoAssunto(a.id);
        if (!def) continue; // assunto removido de data/ depois de gravado
        const opcao = def.opcoes.find((o) => o.omissao) || def.opcoes[def.opcoes.length - 1];
        aplicarEfeitos(opcao.efeitos, def.id);
        registarDecisao(def, opcao, true);
        logConsole(
            `⌛ Gabinete: sem decisão sobre "${def.titulo}". Aplicado: ${opcao.rotulo} (${descreverEfeitos(opcao.efeitos)}).`,
            'warn',
        );
    }
    return expirados.length;
}

// Novos assuntos no fecho do turno, conforme condição e probabilidade. Devolve quantos chegaram.
function gerarAssuntos(ctx) {
    let novos = 0;
    for (const def of ASSUNTOS) {
        if (novos >= GABINETE.maxNovosPorTurno || state.gabinete.caixa.length >= GABINETE.maxCaixa) break;
        if (state.gabinete.caixa.some((a) => a.id === def.id)) continue;
        if (state.gabinete.historico.some((h) => h.id === def.id && state.turnCount - h.turno < GABINETE.intervaloRepeticao)) continue;
        if (def.condicao && !def.condicao(state, ctx)) continue;
        if (aleatorio() >= def.probabilidade) continue;
        state.gabinete.caixa.push({ uid: state.gabinete.seq++, id: def.id, chegada: state.turnCount, prazo: state.turnCount + def.prazo });
        aplicarEfeitos(def.aoChegar, def.id);
        logConsole(`📨 Gabinete: novo assunto, "${def.titulo}".`, def.categoria === 'crise' ? 'alert' : 'warn');
        novos++;
    }
    return novos;
}

// Chamado em fecharTurno(), depois das contas: avança efeitos, aplica prazos e traz assuntos novos
function processarGabinete(ctx) {
    avancarModificadores();
    const expirados = expirarAssuntos();
    const novos = gerarAssuntos(ctx);
    return { expirados, novos };
}
