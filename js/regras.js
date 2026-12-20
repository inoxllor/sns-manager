// --- REGRAS DE CÁLCULO (sem DOM): alocação, ritmo de atendimento, capacidades ---
function pessoalDoSector(sectorId) {
    return state.staff.filter((s) => s.assignedSector === sectorId);
}
function perkAplicavel(perk, papel, sectorId) {
    return (
        perk &&
        Array.isArray(perk.papeis) &&
        perk.papeis.includes(papel) &&
        (!perk.sectores || perk.sectores.includes(sectorId))
    );
}
function bonusPerk(papel, efeito, sectorId) {
    return state.staff
        .filter((s) => s.role === papel && s.assignedSector === sectorId)
        .reduce(
            (total, s) =>
                total +
                (s.perks || []).reduce((subtotal, id) => {
                    const perk = PERKS[id];
                    return subtotal + (perkAplicavel(perk, s.role, sectorId) && perk.efeito === efeito ? perk.valor : 0);
                }, 0),
            0,
        );
}
function equipDoSector(sectorId) {
    return state.equipment.filter((e) => e.sector === sectorId);
}
function equipPorAlocar() {
    return state.equipment.filter((e) => !e.sector);
}
// Ritmo = capacidade base ajustada pelos perks percentuais, fadiga e equipamento.
function ritmoAtendimento(sectorId) {
    const equipa = pessoalDoSector(sectorId);
    if (equipa.length === 0) return 0;
    let ritmo = 0.5 + equipa.length;
    const bonusPercentual = equipa.reduce(
        (total, s) =>
            total +
            (s.perks || []).reduce((subtotal, id) => {
                const perk = PERKS[id];
                return subtotal + (perkAplicavel(perk, s.role, sectorId) && perk.efeito === 'ritmo' ? perk.valor : 0);
            }, 0),
        0,
    );
    ritmo *= 1 + bonusPercentual;
    const penalizacao = equipa.reduce((total, s) => total + Math.max(0, s.fatigue - 40) * 0.002, 0);
    ritmo *= Math.max(0.55, 1 - penalizacao);
    equipDoSector(sectorId).forEach((e) => {
        ritmo += EQUIP_CATALOG[e.tipo].throughput || 0;
    });
    if (state.chiefDoctorId && SECTORS[sectorId] && SECTORS[sectorId].papelReq === 'medico') ritmo *= 1.15;
    return ritmo;
}
// Fator de velocidade de diagnóstico global (MCDT): 1.0 = normal, >1 mais rápido
function fatorMCDT() {
    let f = 1.0;
    const tecnicos = pessoalDoSector('mcdt').length;
    f += tecnicos * 0.1 + bonusPerk('tecnico', 'mcdt', 'mcdt');
    equipDoSector('mcdt').forEach((e) => {
        f += EQUIP_CATALOG[e.tipo].mcdt || 0;
    });
    return f;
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
