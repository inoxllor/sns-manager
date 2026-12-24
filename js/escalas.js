// --- ESCALAS SEMANAIS E REFORÇOS (sem DOM) ---
// Cada profissional tem um sector habitual (assignedSector) e uma escala semanal (p.semana: 7 códigos
// de turno, '' = folga) que se repete todas as semanas (HORARIO em js/config.js). Está presente no
// sector nas horas do seu turno; fora delas descansa. O salário paga-se à hora trabalhada (salário de
// 12 h ÷ 12) e as horas acima de 40 por semana pagam-se como horas extra. Tarefeiros cobrem horas
// sem ninguém no sector; com state.tarefeirosAuto entram sozinhos no início do turno.

const HORAS_SEMANA = 168;

// --- HORAS DA SEMANA ---
// Hora da semana (0–167) em que começa um turno de jogo: turnos pares de dia (08h), ímpares de noite (20h)
function horaSemanaDoTurno(t = state.turnCount) {
    const dia = Math.floor(t / 2) % 7;
    return dia * 24 + (t % 2 === 0 ? 8 : 20);
}
function diaDoTurno(t = state.turnCount) {
    return Math.floor(t / 2) % 7;
}
// Hora da semana agora: a hora do passo durante o turno (a prorrogação fica na última hora), o início
// do próximo turno entre turnos
function horaSemanaAgora() {
    const i = state.shiftRunning ? Math.min(11, Math.floor(Math.max(0, state.shiftMinutes - 1) / 60)) : 0;
    return (horaSemanaDoTurno() + i) % HORAS_SEMANA;
}
// As 12 horas da semana do turno de jogo atual (ou do próximo, entre turnos)
function horasDoTurnoDeJogo() {
    const ini = horaSemanaDoTurno();
    return Array.from({ length: 12 }, (_, k) => (ini + k) % HORAS_SEMANA);
}

function duracaoTurnoDe(papel) {
    return HORARIO.duracao[papel] || 12;
}
function codigosDoPapel(papel) {
    return Object.keys(HORARIO.turnos[duracaoTurnoDe(papel)]);
}
// Primeira hora da semana de um turno de trabalho (pode passar das 167: o turno vira para a semana seguinte)
function inicioTurnoTrabalho(dia, codigo, papel) {
    const t = HORARIO.turnos[duracaoTurnoDe(papel)][codigo];
    return t ? dia * 24 + t.inicio : null;
}

// --- PRESENÇA ---
// Trabalha nesta hora da semana segundo a escala (sem contar baixa nem sector)
function trabalhaNaHora(p, h) {
    if (p.tarefeiro) return Array.isArray(p.horas) && p.horas.includes(h);
    if (!Array.isArray(p.semana)) return false;
    const dur = duracaoTurnoDe(p.role);
    const diaH = Math.floor(h / 24) % 7;
    // O turno pode ter começado no próprio dia ou no anterior (noites)
    for (const dia of [diaH, (diaH + 6) % 7]) {
        const ini = inicioTurnoTrabalho(dia, p.semana[dia], p.role);
        if (ini !== null && (h - ini + HORAS_SEMANA * 2) % HORAS_SEMANA < dur) return true;
    }
    return false;
}
function horasNoTurnoDeJogo(p) {
    return horasDoTurnoDeJogo().filter((h) => trabalhaNaHora(p, h)).length;
}
// Horas por semana da escala de um profissional
function horasSemana(p) {
    if (!Array.isArray(p.semana)) return 0;
    return p.semana.filter((c) => c).length * duracaoTurnoDe(p.role);
}

function estadoEscala(p) {
    if (p.escala === 'baixa') return 'baixa';
    return horasNoTurnoDeJogo(p) > 0 ? 'servico' : 'folga';
}
// Está a trabalhar agora (entre turnos: à hora de início do próximo turno)
function deServico(p) {
    return p.escala !== 'baixa' && trabalhaNaHora(p, horaSemanaAgora());
}
// Equipa habitual de um sector (presente ou não); pessoalDoSector (js/regras.js) só conta quem está lá agora
function equipaDoSector(sectorId) {
    return state.staff.filter((s) => s.assignedSector === sectorId);
}
// Pessoas do sector presentes numa hora da semana. Para planear a semana (semTarefeiros) não contam
// os tarefeiros, que só ficam um turno.
function presentesNaHora(sectorId, h, exceto = null, semTarefeiros = false) {
    return state.staff.filter(
        (s) =>
            s !== exceto &&
            !(semTarefeiros && s.tarefeiro) &&
            s.assignedSector === sectorId &&
            s.escala !== 'baixa' &&
            trabalhaNaHora(s, h),
    ).length;
}

// --- HORAS EXTRA ---
// Horas trabalhadas nos turnos anteriores da semana (janela de ESCALA.janela turnos com o atual)
function horasRecentesDe(p) {
    return (p.horasRecentes || []).reduce((t, x) => t + x, 0);
}
// Horas extra de um turno com h horas: o que passa das 40 na janela da semana
function horasExtraDe(p, h) {
    if (p.tarefeiro) return 0;
    return Math.min(h, Math.max(0, horasRecentesDe(p) + h - HORARIO.horasContrato));
}
// O próximo turno (ou o atual) já passa as 40 h da semana
function emHorasExtra(p) {
    return horasExtraDe(p, horasNoTurnoDeJogo(p)) > 0;
}

// --- REGRAS DE UM TURNO NA ESCALA ---
// Pode fazer o turno 'codigo' no dia: sem outro turno nesse dia, dentro do limite de horas e com
// HORARIO.descansoMinimo horas de descanso antes e depois dos outros turnos da semana.
function podeFazerTurno(p, dia, codigo, limite = HORARIO.horasContrato) {
    if (!Array.isArray(p.semana) || p.semana[dia]) return false;
    const dur = duracaoTurnoDe(p.role);
    if (horasSemana(p) + dur > limite) return false;
    const ini = inicioTurnoTrabalho(dia, codigo, p.role);
    if (ini === null) return false;
    return p.semana.every((c, d) => {
        if (!c) return true;
        const outro = inicioTurnoTrabalho(d, c, p.role);
        const depois = (outro - (ini + dur) + HORAS_SEMANA * 2) % HORAS_SEMANA; // descanso até ao outro turno
        const antes = (ini - (outro + dur) + HORAS_SEMANA * 2) % HORAS_SEMANA; // descanso desde o outro turno
        return depois >= HORARIO.descansoMinimo && antes >= HORARIO.descansoMinimo;
    });
}

// Pares (dia, código) pela ordem de preenchimento: dias espalhados e o turno a rodar de dia para dia,
// para quem está sozinho no sector alternar dias e noites
function ordemTurnos(papel) {
    const codigos = codigosDoPapel(papel);
    const pares = [];
    HORARIO.ordemDias.forEach((dia, i) => {
        for (let k = 0; k < codigos.length; k++) pares.push([dia, codigos[(i + k) % codigos.length]]);
    });
    return pares;
}

// Quantos do sector fazem esse turno nesse dia (a lotação conta quem lá está ao mesmo tempo)
function noTurno(equipa, dia, codigo) {
    return equipa.filter((p) => p.semana[dia] === codigo).length;
}

// Preenche os turnos do sector com a equipa: primeiro uma pessoa em cada turno (cobertura), depois
// mais até à lotação ('completo'). Cada um até 40 h, quem tem menos horas primeiro.
function preencherSector(sectorId, equipa, nivel) {
    if (!equipa.length) return;
    const sec = SECTORS[sectorId];
    const pares = ordemTurnos(sec.papelReq);
    const rondas = nivel === 'minimo' ? 1 : sec.slots;
    for (let r = 1; r <= rondas; r++) {
        for (const [dia, codigo] of pares) {
            if (noTurno(equipa, dia, codigo) >= r) continue;
            const cand = equipa
                .filter((p) => podeFazerTurno(p, dia, codigo))
                .sort((a, b) => horasSemana(a) - horasSemana(b) || a.fatigue - b.fatigue || a.id - b.id)[0];
            if (cand) cand.semana[dia] = codigo;
        }
    }
}

// Gera a escala semanal de toda a equipa. nivel 'completo': todos até 40 h, até à lotação dos
// sectores; 'minimo': só uma pessoa por sector em cada turno (os restantes ficam de folga).
function gerarEscala(nivel = 'completo') {
    alocarLivres();
    const quadro = state.staff.filter((p) => !p.tarefeiro);
    quadro.forEach((p) => {
        p.semana = ['', '', '', '', '', '', ''];
    });
    Object.keys(SECTORS).forEach((id) => {
        preencherSector(
            id,
            quadro.filter((p) => p.assignedSector === id && p.escala !== 'baixa'),
            nivel,
        );
    });
}

// Encaixa um profissional na escala do seu sector sem mexer nos outros: primeiro nos turnos sem
// ninguém, depois onde ainda há lugar. Devolve as horas por semana que ficou a fazer.
function encaixarNaEscala(p) {
    p.semana = ['', '', '', '', '', '', ''];
    const sec = SECTORS[p.assignedSector];
    if (!sec || p.tarefeiro) return 0;
    const dur = duracaoTurnoDe(p.role);
    const lotacao = (dia, codigo) => {
        const ini = inicioTurnoTrabalho(dia, codigo, p.role);
        let max = 0;
        for (let k = 0; k < dur; k++) max = Math.max(max, presentesNaHora(p.assignedSector, (ini + k) % HORAS_SEMANA, p, true));
        return max;
    };
    for (let r = 0; r < sec.slots; r++) {
        for (const [dia, codigo] of ordemTurnos(p.role)) {
            if (lotacao(dia, codigo) <= r && podeFazerTurno(p, dia, codigo)) p.semana[dia] = codigo;
        }
    }
    return horasSemana(p);
}

// Garante que há escala: jogo novo ou antigo sem escala gera-a toda; quem tem sector e não tem
// escala (contratado, regressado) encaixa-se.
function garantirEscala() {
    const quadro = state.staff.filter((p) => !p.tarefeiro);
    if (!quadro.some((p) => Array.isArray(p.semana))) {
        gerarEscala('completo');
        return;
    }
    quadro.filter((p) => p.assignedSector && !Array.isArray(p.semana)).forEach(encaixarNaEscala);
}

// Cabe no sector: pode ficar no sector se em nenhuma hora dos seus turnos
// o sector passar da lotação
function cabeNoSector(p, sectorId) {
    const sec = SECTORS[sectorId];
    if (!sec) return false;
    for (let h = 0; h < HORAS_SEMANA; h++) {
        if (trabalhaNaHora(p, h) && presentesNaHora(sectorId, h, p, true) >= sec.slots) return false;
    }
    return true;
}

// Aloca um profissional a um sector (sector habitual). Se os seus turnos não couberem na lotação,
// a escala dele refaz-se nas horas com lugar (só entre turnos; durante o turno recusa).
// Devolve { ok, motivo?, reencaixado? }.
function alocarNoSector(staffId, sectorId) {
    const p = state.staff.find((s) => s.id === staffId);
    const sec = SECTORS[sectorId];
    if (!p || !sec) return { ok: false, motivo: 'invalido' };
    if (p.role !== sec.papelReq) return { ok: false, motivo: 'papel' };
    if (p.escala === 'baixa') return { ok: false, motivo: 'baixa' };
    if (p.assignedSector === sectorId) return { ok: true };
    if (Array.isArray(p.semana) && cabeNoSector(p, sectorId)) {
        p.assignedSector = sectorId;
        return { ok: true };
    }
    if (state.shiftRunning && deServico(p)) return { ok: false, motivo: 'lotacao' };
    p.assignedSector = sectorId;
    if (p.tarefeiro) return { ok: true };
    encaixarNaEscala(p);
    return { ok: true, reencaixado: true };
}

// Põe alguém de serviço ou de folga no próximo turno (só entre turnos). Folga tira o turno desse dia;
// serviço dá-lhe o turno do dia ou da noite (dentro das 48 h e do descanso). Devolve true se mudou.
function definirEscala(staffId, novo) {
    if (state.shiftRunning) return false;
    const p = state.staff.find((s) => s.id === staffId);
    if (!p || p.tarefeiro || p.escala === 'baixa' || !['servico', 'folga'].includes(novo)) return false;
    if (estadoEscala(p) === novo) return false;
    if (!Array.isArray(p.semana)) p.semana = ['', '', '', '', '', '', ''];
    const dia = diaDoTurno();
    if (novo === 'folga') {
        p.semana[dia] = '';
        return true;
    }
    const noite = state.turnCount % 2 === 1;
    const codigo = noite ? 'N' : codigosDoPapel(p.role)[0];
    const anterior = p.semana[dia];
    p.semana[dia] = '';
    if (!podeFazerTurno(p, dia, codigo, HORARIO.horasMaximo)) {
        p.semana[dia] = anterior;
        return false;
    }
    p.semana[dia] = codigo;
    if (!p.assignedSector) voltarAoSector(p);
    return true;
}

// --- GRELHA SEMANAL (ecrã de escalas) ---
// Muda o turno de um dia na escala semanal ('' = folga), só entre turnos. Aceita até HORARIO.horasMaximo
// por semana e exige HORARIO.descansoMinimo horas entre turnos. Devolve { ok, motivo? }
// (motivo: 'turno' a decorrer, 'invalido', 'horas' acima do máximo, 'descanso' curto).
function definirTurnoSemana(staffId, dia, codigo) {
    if (state.shiftRunning) return { ok: false, motivo: 'turno' };
    const p = state.staff.find((s) => s.id === staffId);
    if (!p || p.tarefeiro || dia < 0 || dia > 6) return { ok: false, motivo: 'invalido' };
    if (codigo && !codigosDoPapel(p.role).includes(codigo)) return { ok: false, motivo: 'invalido' };
    if (!Array.isArray(p.semana)) p.semana = ['', '', '', '', '', '', ''];
    const anterior = p.semana[dia];
    p.semana[dia] = '';
    if (!codigo) return { ok: true };
    if (horasSemana(p) + duracaoTurnoDe(p.role) > HORARIO.horasMaximo) {
        p.semana[dia] = anterior;
        return { ok: false, motivo: 'horas' };
    }
    if (!podeFazerTurno(p, dia, codigo, HORARIO.horasMaximo)) {
        p.semana[dia] = anterior;
        return { ok: false, motivo: 'descanso' };
    }
    p.semana[dia] = codigo;
    if (!p.assignedSector) alocarLivres();
    return { ok: true };
}

// Próximo turno válido de um dia, pela ordem folga → turnos do papel → folga (para clicar na grelha).
// Devolve o código aplicado ('' = folga).
function rodarTurnoSemana(staffId, dia) {
    const p = state.staff.find((s) => s.id === staffId);
    if (!p || state.shiftRunning) return null;
    const ciclo = ['', ...codigosDoPapel(p.role)];
    const atual = ciclo.indexOf(p.semana?.[dia] || '');
    for (let k = 1; k <= ciclo.length; k++) {
        const c = ciclo[(atual + k) % ciclo.length];
        if (definirTurnoSemana(staffId, dia, c).ok) return c;
    }
    return null;
}

// Cobertura da semana de um sector: para cada dia e turno do papel, quantos lá estão
// (a lotação é SECTORS[id].slots). { codigos, dias: [{ D: 1, N: 0 }, ...] }
function coberturaSemana(sectorId) {
    const papel = SECTORS[sectorId].papelReq;
    const codigos = codigosDoPapel(papel);
    const equipa = state.staff.filter(
        (p) => !p.tarefeiro && p.assignedSector === sectorId && p.escala !== 'baixa' && Array.isArray(p.semana),
    );
    const dias = Array.from({ length: 7 }, (_, d) => Object.fromEntries(codigos.map((c) => [c, noTurno(equipa, d, c)])));
    return { codigos, dias };
}

// Horas de sector sem ninguém na semana (soma dos turnos vazios × duração)
function horasPorCobrirSemana() {
    return Object.keys(SECTORS).reduce((t, id) => {
        const dur = duracaoTurnoDe(SECTORS[id].papelReq);
        const { dias } = coberturaSemana(id);
        return t + dias.reduce((a, dia) => a + Object.values(dia).filter((n) => n === 0).length * dur, 0);
    }, 0);
}

// Quem volta da baixa regressa ao sector onde estava
function voltarAoSector(p) {
    const sec = p.sectorAnterior;
    if (sec && SECTORS[sec] && SECTORS[sec].papelReq === p.role) p.assignedSector = sec;
    p.sectorAnterior = null;
}

// --- TAREFEIROS ---
// Horas do turno de jogo sem ninguém no sector: { sectorId: [horas da semana] }
function buracosDoTurno() {
    const r = {};
    Object.keys(SECTORS).forEach((id) => {
        const horas = horasDoTurnoDeJogo().filter((h) => presentesNaHora(id, h) === 0);
        if (horas.length) r[id] = horas;
    });
    return r;
}

function criarTarefeiro(role, sectorId, horas) {
    const [min, max] = TAREFEIRO.exp;
    const p = {
        id: state.pessoaSeq++,
        name: TAREFEIRO.nomes[role],
        role,
        spec: 'Tarefeiro',
        exp: Math.round(min + aleatorio() * (max - min)),
        salary: TAREFEIRO.custo[role],
        avatarIdx: Math.floor(aleatorio() * NUM_AVATARES),
        perks: [],
        fatigue: 0,
        assignedSector: sectorId,
        escala: 'servico',
        horas,
        horasRecentes: [],
        tarefeiro: true,
    };
    state.staff.push(p);
    return p;
}

// Tarefeiro manual: faz o próximo turno inteiro (12 h) no sector do papel com mais horas por cobrir.
// Devolve o profissional ou null.
function contratarTarefeiro(role) {
    if (state.shiftRunning || !TAREFEIRO.custo[role]) return null;
    const buracos = buracosDoTurno();
    const sectores = Object.keys(SECTORS).filter((id) => SECTORS[id].papelReq === role);
    const sec = [...sectores].sort((a, b) => (buracos[b] || []).length - (buracos[a] || []).length)[0] || null;
    return criarTarefeiro(role, sec, horasDoTurnoDeJogo());
}
function dispensarTarefeiro(staffId) {
    if (state.shiftRunning) return false;
    const idx = state.staff.findIndex((s) => s.id === staffId && s.tarefeiro);
    if (idx === -1) return false;
    state.staff.splice(idx, 1);
    return true;
}

// Tarefeiros automáticos: um por sector, só nas horas do turno sem ninguém. Devolve { tarefeiros, horas }.
function cobrirBuracosComTarefeiros() {
    const r = { tarefeiros: 0, horas: 0 };
    Object.entries(buracosDoTurno()).forEach(([id, horas]) => {
        criarTarefeiro(SECTORS[id].papelReq, id, horas);
        r.tarefeiros++;
        r.horas += horas.length;
    });
    return r;
}

// Quem está sem sector (e não está de baixa) vai para o sector do seu papel com menos gente para a lotação
function alocarLivres() {
    state.staff
        .filter((p) => !p.assignedSector && p.escala !== 'baixa' && !p.tarefeiro)
        .forEach((p) => {
            const opcoes = Object.keys(SECTORS)
                .filter((id) => SECTORS[id].papelReq === p.role)
                .sort((a, b) => equipaDoSector(a).length / SECTORS[a].slots - equipaDoSector(b).length / SECTORS[b].slots);
            if (opcoes.length) p.assignedSector = opcoes[0];
        });
    // Sector sem equipa: vem alguém do mesmo papel de um sector com mais de uma pessoa
    // (a ordem de SECTORS é a prioridade: Reanimação antes de Amarelos)
    const ordem = Object.keys(SECTORS);
    ordem.forEach((id) => {
        if (equipaDoSector(id).some((p) => !p.tarefeiro && p.escala !== 'baixa')) return;
        const papel = SECTORS[id].papelReq;
        const origem = ordem.find(
            (o) =>
                o !== id &&
                SECTORS[o].papelReq === papel &&
                equipaDoSector(o).filter((p) => !p.tarefeiro && p.escala !== 'baixa').length > 1,
        );
        if (origem) equipaDoSector(origem).filter((p) => !p.tarefeiro && p.escala !== 'baixa')[0].assignedSector = id;
    });
}

// Início do turno: garante a escala, refaz a semana na escala automática, põe os contadores de horas a
// zero e chama os tarefeiros automáticos. Devolve { tarefeiros, horas } dos tarefeiros automáticos.
function iniciarEscalaDoTurno() {
    garantirEscala();
    if (state.escalaAuto && state.turnCount % ESCALA.janela === 0) gerarEscala('completo');
    state.staff.forEach((p) => {
        p.horasTrabalhadas = 0;
    });
    const r = state.tarefeirosAuto ? cobrirBuracosComTarefeiros() : { tarefeiros: 0, horas: 0 };
    if (r.tarefeiros) logConsole(`🧳 ${r.tarefeiros} tarefeiro(s) cobrem ${r.horas} h sem pessoal neste turno.`, 'warn');
    return r;
}

// Fecho do turno: salários à hora de quem trabalhou (com horas extra), tarefeiros saem, baixas novas.
// Devolve { salarios, horasExtra, tarefeiros, baixasNovas, deServico, horas }.
function fecharEscalaDoTurno() {
    const r = { salarios: 0, horasExtra: 0, tarefeiros: 0, baixasNovas: 0, deServico: 0, horas: 0 };
    const fSal = modificador('salarios');
    for (const p of state.staff) {
        const h = p.horasTrabalhadas || 0;
        const trabalhou = h > 0;
        p.trabalhou = trabalhou;
        if (trabalhou) {
            r.deServico++;
            r.horas += h;
            const porHora = (p.salary / 12) * fSal;
            const extra = horasExtraDe(p, h);
            const custo = (h + extra * (ESCALA.fatorHorasExtra - 1)) * porHora;
            r.salarios += custo;
            r.horasExtra += extra * (ESCALA.fatorHorasExtra - 1) * porHora;
            if (p.tarefeiro) r.tarefeiros += custo;
        }
        if (!p.tarefeiro) p.horasRecentes = [...(p.horasRecentes || []), h].slice(-(ESCALA.janela - 1));
        p.horasTrabalhadas = 0;
        // Baixas: quem está de baixa conta um turno; quem trabalhou exausto pode adoecer
        if (p.escala === 'baixa') {
            p.baixaTurnos--;
            if (p.baixaTurnos <= 0) {
                p.escala = 'servico';
                voltarAoSector(p);
                logConsole(`🩺 ${p.name} regressou da baixa.`, 'success');
            }
        } else if (trabalhou && !p.tarefeiro && p.fatigue > ESCALA.baixaLimiar) {
            if (aleatorio() < (p.fatigue - ESCALA.baixaLimiar) * ESCALA.baixaRiscoPorPonto) {
                const [min, max] = ESCALA.baixaTurnos;
                p.escala = 'baixa';
                p.baixaTurnos = min + Math.floor(aleatorio() * (max - min + 1));
                p.sectorAnterior = p.assignedSector;
                p.assignedSector = null;
                r.baixasNovas++;
                logConsole(`🤒 ${p.name} entrou de baixa por exaustão (${p.baixaTurnos} turnos).`, 'alert');
            }
        }
    }
    state.staff = state.staff.filter((p) => !p.tarefeiro);
    r.salarios = Math.round(r.salarios);
    r.horasExtra = Math.round(r.horasExtra);
    r.tarefeiros = Math.round(r.tarefeiros);
    return r;
}

// Custo previsto do próximo turno em salários (para o ecrã de escalas), com os tarefeiros automáticos
// que vão cobrir as horas sem ninguém
function custoPrevistoTurno() {
    const fSal = modificador('salarios');
    let total = state.staff.reduce((t, p) => {
        if (p.escala === 'baixa' || !p.assignedSector) return t;
        const h = horasNoTurnoDeJogo(p);
        return t + (h + horasExtraDe(p, h) * (ESCALA.fatorHorasExtra - 1)) * (p.salary / 12) * fSal;
    }, 0);
    if (state.tarefeirosAuto && !state.shiftRunning) total += custoTarefeirosPrevisto();
    return Math.round(total);
}
// Custo de cobrir com tarefeiros as horas do próximo turno sem ninguém
function custoTarefeirosPrevisto() {
    const horas = Object.entries(buracosDoTurno());
    return Math.round(
        horas.reduce((t, [id, h]) => t + h.length * (TAREFEIRO.custo[SECTORS[id].papelReq] / 12), 0) * modificador('salarios'),
    );
}

// --- RISCO DE BAIXA PREVISTO ---
// Fadiga no fim do turno se o profissional cumprir a escala até ao fim (sem contar a prorrogação):
// ganha fadiga nas horas em que está no sector e descansa nas outras.
function fadigaPrevistaFimTurno(p) {
    const total = state.shiftDuration / 15;
    const feitos = state.shiftRunning ? Math.floor(state.shiftMinutes / 15) : 0;
    const ini = horaSemanaDoTurno();
    const reducao = Math.min(1, bonusPerkDe(p, 'fadiga', p.assignedSector));
    const porPasso = (FADIGA.porPasso[estrategiaDe(p)] || FADIGA.porPasso.padrao) * (1 - reducao) * modificador('fadiga');
    let f = p.fatigue;
    for (let k = feitos + 1; k <= total; k++) {
        const h = (ini + Math.min(11, Math.floor((k * 15 - 1) / 60))) % HORAS_SEMANA;
        const presente = p.assignedSector && p.escala !== 'baixa' && trabalhaNaHora(p, h);
        f = presente ? Math.min(100, f + porPasso) : Math.max(0, f - FADIGA.recuperacaoSemSector);
    }
    return f;
}

// Quem acaba o turno com risco de baixa, do maior risco para o menor: [{ id, nome, sector, fadiga, risco }]
// risco = probabilidade de entrar de baixa no fecho (a mesma regra de fecharEscalaDoTurno).
function riscoBaixaPrevisto() {
    return state.staff
        .filter((p) => !p.tarefeiro && p.assignedSector && estadoEscala(p) === 'servico')
        .map((p) => {
            const fadiga = Math.round(fadigaPrevistaFimTurno(p));
            const risco = Math.min(1, Math.max(0, (fadiga - ESCALA.baixaLimiar) * ESCALA.baixaRiscoPorPonto));
            return { id: p.id, nome: p.name, sector: p.assignedSector, fadiga, risco: Math.round(risco * 100) / 100 };
        })
        .filter((r) => r.risco > 0)
        .sort((a, b) => b.risco - a.risco);
}

// Aviso único a AVISO_BAIXA_MINUTOS do fim do turno (chamado em cada passo)
function avisarRiscoBaixa() {
    if (state.turno.avisouBaixa || state.shiftMinutes < state.shiftDuration - AVISO_BAIXA_MINUTOS) return null;
    state.turno.avisouBaixa = true;
    const lista = riscoBaixaPrevisto();
    if (!lista.length) return lista;
    const nomes = lista
        .slice(0, 3)
        .map((r) => `${r.nome} (${Math.round(r.risco * 100)}%)`)
        .join(', ');
    logConsole(
        `🤒 Risco de baixa no fecho: ${nomes}${lista.length > 3 ? ` e mais ${lista.length - 3}` : ''}. Tirar do sector na última hora deixa descansar.`,
        'warn',
    );
    mostrarToast(`🤒 ${lista.length} profissional(is) em risco de baixa no fim do turno`);
    return lista;
}

// --- PRESETS DE ESCALA ---
// Lista para a interface: os fixos (PRESETS_ESCALA) e os guardados pelo jogador
function listaPresetsEscala() {
    return [
        ...Object.entries(PRESETS_ESCALA).map(([id, p]) => ({ id, nome: p.nome, desc: p.desc, fixo: true })),
        ...state.presetsEscala.map((p) => ({
            id: p.id,
            nome: p.nome,
            desc: `${p.servico.length} na escala · guardado por ti`,
            fixo: false,
        })),
    ];
}

// Guarda a escala semanal atual (turnos, sectores e estratégias). O mesmo nome substitui.
// Devolve o preset ou null (nome vazio, turno a decorrer ou limite atingido).
function guardarPresetEscala(nome) {
    const n = String(nome || '')
        .trim()
        .slice(0, 30);
    if (!n || state.shiftRunning) return null;
    const existente = state.presetsEscala.findIndex((p) => p.nome === n);
    if (existente === -1 && state.presetsEscala.length >= PRESETS_MAX) return null;
    const quadro = state.staff.filter((p) => !p.tarefeiro && p.escala !== 'baixa');
    const preset = {
        id: existente === -1 ? `u${Date.now().toString(36)}${state.presetsEscala.length}` : state.presetsEscala[existente].id,
        nome: n,
        medicos: state.strategyDoctors,
        enfermeiros: state.strategyNurses,
        quadro: quadro.map((p) => p.id), // quem existia ao guardar (os novos encaixam-se)
        servico: quadro.filter((p) => horasSemana(p) > 0).map((p) => p.id),
        sectores: Object.fromEntries(quadro.filter((p) => p.assignedSector).map((p) => [p.id, p.assignedSector])),
        semanas: Object.fromEntries(quadro.map((p) => [p.id, [...(p.semana || ['', '', '', '', '', '', ''])]])),
    };
    if (existente === -1) state.presetsEscala.push(preset);
    else state.presetsEscala[existente] = preset;
    return preset;
}

function apagarPresetEscala(id) {
    const antes = state.presetsEscala.length;
    state.presetsEscala = state.presetsEscala.filter((p) => p.id !== id);
    return state.presetsEscala.length < antes;
}

// Aplica um preset (só entre turnos). Quem está de baixa fica de baixa; quem entrou depois de
// guardado o preset encaixa-se na escala. Devolve { deServico, folga } do próximo turno ou null.
function aplicarPresetEscala(id) {
    if (state.shiftRunning) return null;
    const fixo = PRESETS_ESCALA[id];
    const guardado = state.presetsEscala.find((p) => p.id === id);
    if (!fixo && !guardado) return null;
    const preset = fixo || guardado;
    state.strategyDoctors = preset.medicos;
    state.strategyNurses = preset.enfermeiros;
    const quadro = state.staff.filter((p) => !p.tarefeiro && p.escala !== 'baixa');

    if (guardado) {
        for (const p of quadro) {
            const sec = guardado.sectores[p.id];
            if (SECTORS[sec]?.papelReq === p.role) p.assignedSector = sec;
        }
        if (guardado.semanas) {
            const novos = [];
            for (const p of quadro) {
                const s = guardado.semanas[p.id];
                if (Array.isArray(s)) p.semana = [...s];
                else novos.push(p);
            }
            alocarLivres();
            novos.forEach(encaixarNaEscala);
        } else {
            // Presets guardados antes das escalas semanais: só os sectores contam
            gerarEscala('completo');
        }
    } else {
        gerarEscala(fixo.folgaMaxima ? 'minimo' : 'completo');
    }
    return {
        deServico: state.staff.filter((p) => estadoEscala(p) === 'servico').length,
        folga: quadro.filter((p) => estadoEscala(p) === 'folga').length,
    };
}

// Jogo novo: a equipa inicial começa com a escala semanal já feita (main.js guarda este estado inicial)
garantirEscala();
