// --- CALENDÁRIO PORTUGUÊS (motor sem DOM) ---
// Cada mês da Liga (14 turnos) é um mês do ano. As épocas de data/calendario.js mudam a procura, a mistura de
// prioridades na triagem e as camas de internamento. É tudo fixo e previsível: não gasta aleatorio().

function calendarioVazio() {
    return { mesInicial: CALENDARIO.mesInicial };
}

function mesDoTurno(t = state.turnCount) {
    return (state.calendario.mesInicial + Math.floor(t / LIGA.turnosPorMes)) % 12;
}

function zonaDoHospital(id = state.hospitalId) {
    return Object.keys(ZONAS_HOSPITAIS).find((z) => ZONAS_HOSPITAIS[z].includes(id)) || 'interior';
}

// Efeitos de uma época no hospital do jogador, ou null se lá não acontece
function efeitosDaEpoca(epoca) {
    if (epoca.hospitais && !epoca.hospitais.includes(state.hospitalId)) return null;
    const zona = zonaDoHospital();
    return epoca.porZona && zona in epoca.porZona ? epoca.porZona[zona] : epoca.efeitos;
}

// Épocas a decorrer num turno. Os cenários têm as suas próprias condições: não contam com o calendário.
function epocasDoTurno(t = state.turnCount) {
    if (cenarioAtivo()) return [];
    const mes = mesDoTurno(t);
    const dia = Math.floor(t / 2) % 7;
    const hora = t % 2 === 0 ? 'dia' : 'noite';
    return EPOCAS_ANO.filter(
        (e) => e.mes === mes && dia >= e.dias[0] && dia <= e.dias[1] && (!e.hora || e.hora === hora) && efeitosDaEpoca(e),
    );
}

// Multiplicador do calendário: 'afluencia' ou 'internamento'
function fatorCalendario(tipo, t = state.turnCount) {
    return epocasDoTurno(t).reduce((f, e) => f * (efeitosDaEpoca(e)[tipo] ?? 1), 1);
}

// Parte acumulada de cada prioridade na triagem (Manchester), com a mistura da época
function limitesTriagem() {
    const pesos = SALAS.map((sala) =>
        epocasDoTurno().reduce((p, e) => p * (efeitosDaEpoca(e).mistura?.[sala] ?? 1), AFLUENCIA.prioridades[sala]),
    );
    const total = pesos.reduce((a, b) => a + b, 0);
    let acumulado = 0;
    return pesos.map((p) => {
        acumulado += p / total;
        return acumulado;
    });
}

// Épocas que começam nos próximos n turnos (sem as que já estão a decorrer): [{ epoca, faltam }]
function proximasEpocas(n = LIGA.turnosPorMes) {
    const vistas = new Set(epocasDoTurno().map((e) => e.id));
    const lista = [];
    for (let k = 1; k <= n; k++) {
        for (const epoca of epocasDoTurno(state.turnCount + k)) {
            if (vistas.has(epoca.id)) continue;
            vistas.add(epoca.id);
            lista.push({ epoca, faltam: k });
        }
    }
    return lista;
}

// Efeitos em texto: "mais 18% de doentes · mais Laranjas · menos camas"
function descreverEpoca(epoca) {
    const ef = efeitosDaEpoca(epoca);
    if (!ef) return '';
    const partes = [];
    const pct = (v) => `${v > 1 ? 'mais' : 'menos'} ${Math.round(Math.abs(v - 1) * 100)}%`;
    if (ef.afluencia && ef.afluencia !== 1) partes.push(`${pct(ef.afluencia)} de doentes`);
    for (const [sala, v] of Object.entries(ef.mistura || {})) {
        partes.push(`${v > 1 ? 'mais' : 'menos'} casos de ${NOME_SECTOR_CURTO[sala]}`);
    }
    if (ef.internamento) partes.push(`${pct(ef.internamento)} de camas de internamento`);
    return partes.join(' · ');
}

if (!state.calendario) state.calendario = calendarioVazio();
