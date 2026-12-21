// --- MORAL E CONVERSAS INDIVIDUAIS (sem DOM) ---
// Cada profissional tem moral de 0 a 100 (MORAL em js/config.js). Quem anda desmotivado faz pedidos
// (aumento, menos horas, mudança de sector; textos em data/pessoal.js) e, se ficar muito tempo em baixo,
// demite-se e vai para o privado. A moral mexe no rendimento (fatorMoral em rendimentoProfissional).

function moralDe(p) {
    return typeof p?.moral === 'number' ? p.moral : MORAL.referencia;
}
function fatorMoral(p) {
    return 1 + (moralDe(p) - MORAL.referencia) * MORAL.pesoRendimento;
}
function mudarMoral(p, delta) {
    if (!p || p.tarefeiro) return;
    p.moral = Math.round(Math.max(0, Math.min(100, moralDe(p) + delta)));
}
function garantirMoral(p) {
    if (!p || p.tarefeiro) return p;
    if (typeof p.moral !== 'number') p.moral = MORAL.inicial;
    if (p.pedido === undefined) p.pedido = null;
    if (typeof p.turnosDesmotivado !== 'number') p.turnosDesmotivado = 0;
    return p;
}

// Salário que o mercado paga pela experiência deste profissional (mesma regra dos candidatos novos)
function valorMercado(p) {
    const papel = GERADOR_CANDIDATOS.papeis[p.role];
    if (!papel) return p.salary;
    const t = Math.max(0, Math.min(1, (p.exp - papel.exp[0]) / (papel.exp[1] - papel.exp[0])));
    return Math.round((papel.salario[0] + t * (papel.salario[1] - papel.salario[0])) / 5) * 5;
}
// Percentagem do salário abaixo do valor de mercado (0 se ganha o mesmo ou mais)
function faltaSalarial(p) {
    const v = valorMercado(p);
    return v > p.salary ? ((v - p.salary) / v) * 100 : 0;
}

// Feitio: uns são mais exigentes do que outros (fixo, tirado do id; não gasta aleatorio())
function feitio(p) {
    return (hashInteiro((p.id || 0) * 17 + 3) % (2 * MORAL.feitio + 1)) - MORAL.feitio;
}
// Moral para onde a pessoa tende, com as condições deste turno. Devolve { alvo, motivos: [texto] }.
function alvoMoral(p, ctx) {
    const m = MORAL;
    const motivos = [];
    let alvo = m.alvoBase + feitio(p) + (ctx.reputacao - m.reputacaoRef) * m.porPontoReputacao;
    const fadiga = Math.max(0, p.fatigue - m.fadigaLimiar) * m.porPontoFadiga;
    if (fadiga > 0) motivos.push('cansaço');
    const extra = horasSemana(p) > HORARIO.horasContrato ? m.horasExtra : 0;
    if (extra) motivos.push('horas extra');
    const mortes = Math.min(ctx.mortes, m.maxMortes) * m.porMorte;
    if (mortes) motivos.push('mortes no serviço');
    const salario = faltaSalarial(p) * m.porPontoSalario;
    if (salario >= 3) motivos.push('salário abaixo do mercado');
    alvo -= fadiga + extra + mortes + salario;
    return { alvo: Math.max(0, Math.min(100, alvo)), motivos };
}

// Pedido mais adequado ao que incomoda a pessoa (sem sorteio)
function tipoPedido(p) {
    if (faltaSalarial(p) >= 5) return 'aumento';
    if (p.fatigue > MORAL.fadigaLimiar || horasSemana(p) > HORARIO.horasContrato) return 'horario';
    if (sectorDesejado(p)) return 'sector';
    return 'aumento';
}
// Sector do mesmo papel onde a especialidade rende mais (null se já lá está ou não há)
function sectorDesejado(p) {
    if (temAfinidade(p, p.assignedSector)) return null;
    return Object.keys(SECTORS).find((id) => SECTORS[id].papelReq === p.role && temAfinidade(p, id)) || null;
}
function salarioPedido(p) {
    return Math.max(valorMercado(p), Math.round((p.salary * (1 + MORAL.aumento)) / 5) * 5);
}
function textoPedido(p) {
    const def = PEDIDOS_PESSOAL[p.pedido?.tipo];
    if (!def) return '';
    return def.texto
        .replace('{nome}', p.name)
        .replace('{sector}', NOME_SECTOR_CURTO[p.pedido.sector] || '')
        .replace('{salario}', p.pedido.salario || '');
}

// Fecho do turno (depois de fecharEscalaDoTurno, antes do descanso). ctx: { mortes, reputacao }.
// Devolve { pedidos: [nomes], saidas: [nomes], media }.
function processarMoral(ctx) {
    const r = { pedidos: [], saidas: [], media: 0 };
    const quadro = state.staff.filter((p) => !p.tarefeiro);
    quadro.forEach((p) => {
        garantirMoral(p);
        if (p.escala === 'baixa') return;
        const { alvo } = alvoMoral(p, ctx);
        p.moral = Math.round(Math.max(0, Math.min(100, p.moral + (alvo - p.moral) * MORAL.aproximacao)));
        // Pedido sem resposta dentro do prazo conta como recusado
        if (p.pedido && state.turnCount >= p.pedido.prazo) {
            mudarMoral(p, MORAL.efeitos.recusar);
            logConsole(`😠 ${p.name} ficou sem resposta ao pedido e está mais desmotivado(a).`, 'warn');
            p.pedido = null;
        }
        if (sistemaDesbloqueado('moral') && !p.pedido && p.moral < MORAL.pedidoLimiar && state.turnCount >= (p.proximoPedido || 0)) {
            const tipo = tipoPedido(p);
            p.pedido = { tipo, chegada: state.turnCount, prazo: state.turnCount + MORAL.pedidoPrazo };
            if (tipo === 'sector') p.pedido.sector = sectorDesejado(p);
            if (tipo === 'aumento') p.pedido.salario = salarioPedido(p);
            p.proximoPedido = state.turnCount + MORAL.pedidoIntervalo;
            r.pedidos.push(p.name);
            logConsole(`${PEDIDOS_PESSOAL[tipo].emoji} ${textoPedido(p)}`, 'warn');
        }
        p.turnosDesmotivado = p.moral < MORAL.saidaLimiar ? p.turnosDesmotivado + 1 : 0;
        if (p.turnosDesmotivado >= MORAL.saidaTurnos) {
            r.saidas.push(p.name);
            saidaProfissional(p);
            logConsole(`🚪 ${p.name} demitiu-se e foi para o privado.`, 'alert');
        }
    });
    const ficam = state.staff.filter((p) => !p.tarefeiro);
    r.media = ficam.length ? Math.round(ficam.reduce((t, p) => t + moralDe(p), 0) / ficam.length) : 0;
    return r;
}

// Sai da equipa (demissão): deixa de ser chefe e sai das escalas
function saidaProfissional(p) {
    state.staff = state.staff.filter((s) => s.id !== p.id);
    if (state.chiefDoctorId === p.id) state.chiefDoctorId = null;
    if (state.chiefNurseId === p.id) state.chiefNurseId = null;
}

// Resposta do diretor a um pedido: 'aceitar', 'conversar' ou 'recusar'. Devolve { ok, motivo?, correuBem? }.
function responderPedido(staffId, resposta) {
    const p = state.staff.find((s) => s.id === staffId);
    if (!p?.pedido) return { ok: false, motivo: 'sem_pedido' };
    const pedido = p.pedido;
    const ef = MORAL.efeitos;
    if (resposta === 'aceitar') {
        if (pedido.tipo === 'aumento') p.salary = pedido.salario;
        if (pedido.tipo === 'horario') tirarUmTurno(p);
        if (pedido.tipo === 'sector') {
            const r = alocarNoSector(p.id, pedido.sector);
            if (!r.ok) return { ok: false, motivo: r.motivo };
        }
        mudarMoral(p, ef.aceitar);
        p.pedido = null;
        return { ok: true };
    }
    if (resposta === 'conversar') {
        const prob = MORAL.conversaBase + (atributo(p, 'equipa') - ATRIBUTOS.referencia) * 0.03 + (state.reputation - 80) * 0.005;
        const correuBem = aleatorio() < prob;
        mudarMoral(p, correuBem ? ef.conversarBem : ef.conversarMal);
        p.pedido = null;
        return { ok: true, correuBem };
    }
    if (resposta === 'recusar') {
        mudarMoral(p, ef.recusar);
        p.pedido = null;
        return { ok: true };
    }
    return { ok: false, motivo: 'resposta' };
}
// Menos horas: tira da semana o último turno (folga a mais)
function tirarUmTurno(p) {
    if (!Array.isArray(p.semana)) return;
    for (let d = 6; d >= 0; d--) {
        if (p.semana[d]) {
            p.semana[d] = '';
            return;
        }
    }
}

// Conversa individual sem pedido: um elogio sobe a moral, no máximo uma vez por semana a cada pessoa
function turnosAteConversa(p) {
    if (typeof p.ultimaConversa !== 'number') return 0;
    return Math.max(0, p.ultimaConversa + MORAL.conversaIntervalo - state.turnCount);
}
function elogiarProfissional(staffId) {
    if (!sistemaDesbloqueado('moral')) return { ok: false, motivo: 'bloqueado' };
    const p = state.staff.find((s) => s.id === staffId);
    if (!p || p.tarefeiro) return { ok: false, motivo: 'invalido' };
    if (turnosAteConversa(p) > 0) return { ok: false, motivo: 'recente' };
    garantirMoral(p);
    mudarMoral(p, MORAL.efeitos.elogio);
    p.ultimaConversa = state.turnCount;
    return { ok: true };
}

function pedidosPendentes() {
    return state.staff.filter((p) => p.pedido);
}
