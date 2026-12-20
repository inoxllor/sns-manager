// --- REGRAS DE CÁLCULO (sem DOM): alocação, ritmo de atendimento, capacidades ---
function pessoalDoSector(sectorId) {
    return state.staff.filter((s) => s.assignedSector === sectorId);
}
function perkAplicavel(perk, papel, sectorId) {
    return perk && Array.isArray(perk.papeis) && perk.papeis.includes(papel) && (!perk.sectores || perk.sectores.includes(sectorId));
}
// Soma dos perks de um profissional com um dado efeito que se aplicam ao seu papel e sector
function bonusPerkDe(p, efeito, sectorId) {
    return (p.perks || []).reduce((total, id) => {
        const perk = PERKS[id];
        return total + (perkAplicavel(perk, p.role, sectorId) && perk.efeito === efeito ? perk.valor : 0);
    }, 0);
}
function equipDoSector(sectorId) {
    return state.equipment.filter((e) => e.sector === sectorId);
}
function equipPorAlocar() {
    return state.equipment.filter((e) => !e.sector);
}
// --- DESEMPENHO DE CADA PROFISSIONAL ---
// Estratégia de escala que se aplica a um profissional (só médicos e enfermeiros têm escolha)
function estrategiaDe(p) {
    if (p.role === 'medico') return state.strategyDoctors;
    if (p.role === 'enfermeiro') return state.strategyNurses;
    return 'padrao';
}
// 1.0 até ao limiar de fadiga; cai até (1 - perdaMaxima) com 100% de fadiga
function fatorFadiga(p) {
    const excesso = Math.max(0, p.fatigue - FADIGA.limiarDesempenho);
    return 1 - (FADIGA.perdaMaxima * excesso) / (100 - FADIGA.limiarDesempenho);
}
function fatorExperiencia(p) {
    return 1 + (p.exp - EXPERIENCIA.referencia) * EXPERIENCIA.peso;
}
function temAfinidade(p, sectorId) {
    return (AFINIDADE_ESPECIALIDADE[p.spec] || []).includes(sectorId);
}
// Qualidade clínica (experiência × especialidade × fadiga): pesa no ritmo e nos erros
function qualidadeProfissional(p, sectorId) {
    const esp = temAfinidade(p, sectorId) ? EXPERIENCIA.bonusEspecialidade : 1;
    return fatorExperiencia(p) * esp * fatorFadiga(p);
}
// Rendimento = qualidade × efeito da estratégia de escala × perks de ritmo (percentuais)
function rendimentoProfissional(p, sectorId) {
    const perks = 1 + bonusPerkDe(p, 'ritmo', sectorId);
    return qualidadeProfissional(p, sectorId) * (FADIGA.ritmoEstrategia[estrategiaDe(p)] || 1) * perks;
}
// Qualidade média da equipa de um sector (0 sem pessoal)
function qualidadeSector(sectorId) {
    const equipa = pessoalDoSector(sectorId);
    if (!equipa.length) return 0;
    return equipa.reduce((t, p) => t + qualidadeProfissional(p, sectorId), 0) / equipa.length;
}

// Ritmo de atendimento efetivo de uma sala = base + rendimento do pessoal + equipamento
function ritmoAtendimento(sectorId) {
    const equipa = pessoalDoSector(sectorId);
    if (equipa.length === 0) return 0;
    let ritmo = 0.5; // base da sala com pessoal
    equipa.forEach((p) => {
        ritmo += rendimentoProfissional(p, sectorId);
    });
    equipDoSector(sectorId).forEach((e) => {
        ritmo += EQUIP_CATALOG[e.tipo].throughput || 0;
    });
    if (state.chiefDoctorId && SECTORS[sectorId] && SECTORS[sectorId].papelReq === 'medico') ritmo *= 1.15;
    return ritmo * modificador('ritmo', sectorId); // decisões do gabinete (contingência, greve, avarias)
}
// Doentes que a triagem classifica por passo (4 por enfermeiro com rendimento 1.0, mais perks de triagem)
function capacidadeTriagem() {
    const equipa = pessoalDoSector('triagem');
    if (!equipa.length) return 1;
    let cap = equipa.reduce((t, p) => t + (4 + bonusPerkDe(p, 'triagem', 'triagem')) * rendimentoProfissional(p, 'triagem'), 0);
    if (state.chiefNurseId) cap *= 1.2;
    cap *= modificador('ritmo', 'triagem');
    return Math.max(1, Math.round(cap));
}
// Fator de velocidade de diagnóstico global (MCDT): 1.0 = normal, >1 mais rápido
function fatorMCDT() {
    let f = 1.0;
    pessoalDoSector('mcdt').forEach((p) => {
        f += (0.1 + bonusPerkDe(p, 'mcdt', 'mcdt')) * rendimentoProfissional(p, 'mcdt');
    });
    equipDoSector('mcdt').forEach((e) => {
        f += EQUIP_CATALOG[e.tipo].mcdt || 0;
    });
    return f;
}
// Hora do relógio (0-23) no momento atual do turno: turnos pares de dia, ímpares de noite
function horaInicioTurno() {
    return state.turnCount % 2 === 0 ? AFLUENCIA.inicioTurnoDia : (AFLUENCIA.inicioTurnoDia + 12) % 24;
}
function horaDoDia() {
    const minuto = Math.max(0, state.shiftMinutes - 1); // o passo que termina às 09:00 ainda conta como 08h
    return (horaInicioTurno() + Math.floor(minuto / 60)) % 24;
}
// Probabilidade de um erro clínico ao tratar um doente nesta sala
function probabilidadeErro(sala) {
    const q = qualidadeSector(sala);
    if (q <= 0) return 0;
    let p = ERROS.base[sala] / (q * q);
    if (state.upgrades.pharmaStock <= 0) p *= FARMACIA.erroSemStock;
    return Math.min(0.5, p);
}

// Recalcula a lotação das salas (base + camas de observação alocadas)
function recalcularCapacidades() {
    SALAS.forEach((sala) => {
        const sectorId = sala;
        let extra = 0;
        equipDoSector(sectorId).forEach((e) => {
            extra += EQUIP_CATALOG[e.tipo].capacidade || 0;
        });
        state.rooms[sala].max = ROOM_BASE[sala] + extra;
        if (state.rooms[sala].current > state.rooms[sala].max) state.rooms[sala].current = state.rooms[sala].max;
    });
}
