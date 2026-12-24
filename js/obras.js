// --- OBRAS DO HOSPITAL (motor sem DOM; dados em data/obras.js) ---
// Uma obra de cada vez. Enquanto dura, o sector perde lugares ou ritmo; no fim ganha para sempre.
// Ao ritmo normal pode atrasar-se (sorteioHistoria(), não gasta aleatorio()); a obra também de noite é mais cara,
// mais curta e não se atrasa. As instalações imediatas do MCDT e do internamento continuam em OBRAS (js/config.js).

function obrasVazio() {
    return { emCurso: null, feitas: [] };
}

// Efeitos das obras num sector: as feitas contam o "depois", a que está em curso conta o "durante"
function efeitosObras(sectorId) {
    const { emCurso, feitas } = state.obras;
    const lista = feitas.filter((id) => OBRAS_GRANDES[id]?.sector === sectorId).map((id) => OBRAS_GRANDES[id].depois);
    if (emCurso && OBRAS_GRANDES[emCurso.id]?.sector === sectorId) lista.push(OBRAS_GRANDES[emCurso.id].durante);
    return lista;
}
// tipo: 'ritmo' ou 'risco' (multiplicadores)
function fatorObras(tipo, sectorId) {
    return efeitosObras(sectorId).reduce((f, e) => f * (e[tipo] ?? 1), 1);
}
function lugaresObras(sectorId) {
    return efeitosObras(sectorId).reduce((t, e) => t + (e.lugares || 0), 0);
}

function orcamentoObra(id, modo = 'normal') {
    const o = OBRAS_GRANDES[id];
    const m = OBRAS_HOSPITAL.modos[modo];
    return { custo: Math.round((o.custo * m.custo) / 100) * 100, turnos: Math.ceil(o.turnos * m.duracao) };
}

// Começa uma obra (só entre turnos, paga à cabeça). Devolve { ok, motivo? }.
function iniciarObra(id, modo = 'normal') {
    if (!OBRAS_GRANDES[id] || !OBRAS_HOSPITAL.modos[modo]) return { ok: false, motivo: 'invalida' };
    if (state.shiftRunning) return { ok: false, motivo: 'turno_a_decorrer' };
    if (state.obras.emCurso) return { ok: false, motivo: 'outra_em_curso' };
    if (state.obras.feitas.includes(id)) return { ok: false, motivo: 'feita' };
    const { custo, turnos } = orcamentoObra(id, modo);
    if (state.budget < custo) return { ok: false, motivo: 'saldo' };
    state.budget -= custo;
    state.obras.emCurso = { id, modo, total: turnos, faltam: turnos, atrasos: 0 };
    libertarLugaresParaObra(OBRAS_GRANDES[id].sector);
    recalcularCapacidades();
    logConsole(`🚧 Começou a obra "${OBRAS_GRANDES[id].nome}": ${turnos} turnos, €${custo.toLocaleString('pt-PT')}.`, 'warn');
    return { ok: true };
}

// Quem estava nas macas que saem volta à fila de espera por sala: ninguém desaparece com a obra
function libertarLugaresParaObra(sectorId) {
    const room = state.rooms[sectorId];
    if (!room) return;
    const perde = Math.min(0, OBRAS_GRANDES[state.obras.emCurso.id].durante.lugares || 0);
    const semLugar = Math.max(0, room.current - (room.max + perde));
    room.current -= semLugar;
    state.flow.triagem += semLugar;
}

// Fecho do turno. Devolve { id, nome, faltam, concluida, atraso } ou null sem obras.
function avancarObra() {
    const c = state.obras.emCurso;
    if (!c) return null;
    const o = OBRAS_GRANDES[c.id];
    if (!o) {
        state.obras.emCurso = null; // obra retirada de data/ depois de gravada
        return null;
    }
    c.faltam--;
    let atraso = null;
    const risco = OBRAS_HOSPITAL.modos[c.modo].atraso;
    if (c.faltam > 0 && risco && c.atrasos < OBRAS_HOSPITAL.maxAtrasos && sorteioHistoria() < risco) {
        atraso = ATRASOS_OBRA[Math.floor(sorteioHistoria() * ATRASOS_OBRA.length)];
        c.atrasos++;
        c.faltam++;
        c.total++;
        logConsole(`🚧 A obra "${o.nome}" atrasou-se um turno: ${atraso}.`, 'warn');
    }
    const concluida = c.faltam <= 0;
    if (concluida) {
        state.obras.emCurso = null;
        state.obras.feitas.push(c.id);
        state.reputation = Math.min(100, state.reputation + OBRAS_HOSPITAL.reputacaoInauguracao);
        recalcularCapacidades();
        logConsole(`🎀 Obra inaugurada: ${o.nome}. ${descreverObra(o.depois)}.`, 'success');
    }
    return { id: c.id, nome: o.nome, emoji: o.emoji, faltam: Math.max(0, c.faltam), concluida, atraso };
}

// "−3 lugares · ritmo +8%"
function descreverObra(ef) {
    const partes = [];
    if (ef.lugares) partes.push(`${ef.lugares > 0 ? '+' : '−'}${Math.abs(ef.lugares)} ${Math.abs(ef.lugares) === 1 ? 'lugar' : 'lugares'}`);
    if (ef.ritmo) partes.push(`ritmo ${ef.ritmo > 1 ? '+' : '−'}${Math.round(Math.abs(ef.ritmo - 1) * 100)}%`);
    if (ef.risco) partes.push(`risco de morte por espera −${Math.round((1 - ef.risco) * 100)}%`);
    return partes.join(' · ');
}

if (!state.obras) state.obras = obrasVazio();
