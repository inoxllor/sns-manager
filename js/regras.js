// --- REGRAS DE CÁLCULO (sem DOM): alocação, ritmo de atendimento, capacidades ---
function pessoalDoSector(sectorId) {
    return state.staff.filter((s) => s.assignedSector === sectorId);
}
function equipDoSector(sectorId) {
    return state.equipment.filter((e) => e.sector === sectorId);
}
function equipPorAlocar() {
    return state.equipment.filter((e) => !e.sector);
}
// Ritmo de atendimento efetivo de uma sala = base + pessoal + equipamento
function ritmoAtendimento(sectorId) {
    const nStaff = pessoalDoSector(sectorId).length;
    if (nStaff === 0) return 0;
    let ritmo = 0.5 + nStaff; // base por profissional presente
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
    f += tecnicos * 0.1;
    equipDoSector('mcdt').forEach((e) => {
        f += EQUIP_CATALOG[e.tipo].mcdt || 0;
    });
    return f;
}
// Recalcula a lotação das salas (base + camas de observação alocadas)
function recalcularCapacidades() {
    SALAS.forEach((sala) => {
        const sectorId = sala; // sala e sector partilham o mesmo id nas salas de cor
        let extra = 0;
        equipDoSector(sectorId).forEach((e) => {
            extra += EQUIP_CATALOG[e.tipo].capacidade || 0;
        });
        state.rooms[sala].max = ROOM_BASE[sala] + extra;
        if (state.rooms[sala].current > state.rooms[sala].max) state.rooms[sala].current = state.rooms[sala].max;
    });
}
