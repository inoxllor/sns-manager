// --- MOTOR DE SIMULAÇÃO (sem DOM) ---
// Funções que alteram o estado num passo de 15 minutos e no fecho do turno.
// Só comunicam com a interface através de logConsole() e mostrarToast(),
// que os testes substituem. A aleatoriedade passa por aleatorio() (js/rng.js).

// Reinicia os contadores no início de um turno (usado pelo browser e pelos testes)
function prepararTurno() {
    state.shiftRunning = true;
    state.turno = { altas: 0, internados: 0, criticosPerdidos: 0, receita: 0, custos: 0 };
    state.avisouProrrogacao = false;
    recalcularCapacidades();
}

// Joga um turno inteiro sem temporizador nem interface (testes e tools/simular.js).
// Devolve o relatório de fecharTurno() mais o número de passos de 15 minutos.
function simularTurnoCompleto() {
    prepararTurno();
    let passos = 0;
    do {
        passoSimulacao();
        passos++;
    } while ((state.shiftMinutes < state.shiftDuration || criticosPorEstabilizar()) && passos < 1000);
    return { ...fecharTurno(), passos };
}

// Um passo de 15 minutos simulados. Não atualiza a interface.
function passoSimulacao() {
    const tempoEsgotado = state.shiftMinutes >= state.shiftDuration;
    // Durante a prorrogação não há novas admissões — foca-se em estabilizar os críticos
    if (!tempoEsgotado) {
        state.shiftMinutes += 15; // Avança de 15 em 15 minutos simulados
        processarEntradaDoentes();
        eventosAleatorios();
    }
    processarAtendimento();
    processarFadiga();
}

// O turno só fecha quando o tempo acabou e Reanimação e Laranja estão livres
function criticosPorEstabilizar() {
    return state.rooms.reanima.current > 0 || state.rooms.laranja.current > 0;
}

function processarEntradaDoentes() {
    const novos = Math.floor(aleatorio() * 5) + 2;
    state.flow.admissao += novos;

    // Triagem: capacidade depende dos enfermeiros de triagem (+ chefe de enfermagem)
    const triadores = pessoalDoSector('triagem').length;
    let capacidadeTriagem = triadores > 0 ? triadores * 4 : 1;
    capacidadeTriagem += bonusPerk('enfermeiro', 'triagem', 'triagem');
    if (state.chiefNurseId) capacidadeTriagem = Math.round(capacidadeTriagem * 1.2);

    const triados = Math.min(state.flow.admissao, capacidadeTriagem);
    state.flow.admissao -= triados;
    state.flow.triagem += triados;

    // Encaminhamento por prioridade Manchester; se a sala-alvo estiver cheia, tenta
    // uma sala de menor prioridade. Quem não arranja vaga fica em espera na triagem.
    const ordem = SALAS;
    const emEspera = state.flow.triagem;
    for (let i = 0; i < emEspera; i++) {
        const rand = aleatorio();
        const alvo = rand < 0.08 ? 'reanima' : rand < 0.28 ? 'laranja' : rand < 0.65 ? 'amarelo' : 'verde';
        let colocado = false;
        for (let k = ordem.indexOf(alvo); k < ordem.length; k++) {
            const sala = ordem[k];
            if (state.rooms[sala].current < state.rooms[sala].max) {
                state.rooms[sala].current++;
                colocado = true;
                break;
            }
        }
        if (colocado) state.flow.triagem--;
    }
}

function processarAtendimento() {
    const mcdt = fatorMCDT();
    const overtime = state.shiftMinutes >= state.shiftDuration;
    SALAS.forEach((sala) => {
        const room = state.rooms[sala];
        if (room.current <= 0) return;

        let ritmo = ritmoAtendimento(sala);
        ritmo *= 0.7 + 0.3 * mcdt; // MCDT acelera o desfecho clínico

        // Em prorrogação, garantir escoamento dos críticos/muito urgentes (reforços/transferências)
        if (overtime && (sala === 'reanima' || sala === 'laranja')) ritmo = Math.max(ritmo, 0.7);

        if (ritmo <= 0) {
            // Sem profissionais: apenas casos verdes se auto-resolvem lentamente
            if (sala === 'verde' && aleatorio() < 0.35) {
                room.current--;
                registarAlta('verde');
            }
            return;
        }

        let n = Math.floor(ritmo);
        if (aleatorio() < ritmo - n) n++;
        n = Math.min(n, room.current);

        for (let i = 0; i < n; i++) {
            room.current--;
            const pInt = sala === 'reanima' ? 0.45 : sala === 'laranja' ? 0.22 : sala === 'amarelo' ? 0.08 : 0.01;
            if (aleatorio() < pInt) {
                state.flow.internados++;
                state.turno.internados++;
            } else registarAlta(sala);
        }
        if (sala === 'reanima') state.reputation = Math.min(100, state.reputation + 0.15 * n);
    });

    // Risco clínico: reanimação com doentes mas sem médico atribuído
    if (pessoalDoSector('reanima').length === 0 && state.rooms.reanima.current > 0 && aleatorio() < 0.25) {
        state.turno.criticosPerdidos++;
        state.reputation = Math.max(0, state.reputation - 1.5);
        state.rooms.reanima.current--;
        logConsole('❌ Doente crítico sem médico na Reanimação — desfecho fatal.', 'alert');
    }
}

function registarAlta(sala) {
    state.flow.altas++;
    state.turno.altas++;
    state.reputation = Math.min(100, state.reputation + 0.04);
}

function processarFadiga() {
    state.staff.forEach((s) => {
        let inc = 2;
        if (s.role === 'medico' && state.strategyDoctors === 'rotativo') inc = 1;
        if (s.role === 'enfermeiro' && state.strategyNurses === 'rotativo') inc = 1;
        if (s.role === 'medico' && state.strategyDoctors === 'intensivo') inc = 4;

        const reducao = (s.perks || []).reduce((total, id) => {
            const perk = PERKS[id];
            return total + (perk && perk.efeito === 'fadiga' ? perk.valor : 0);
        }, 0);
        s.fatigue = Math.min(100, s.fatigue + Math.max(0, inc - reducao));
    });
}

// Eventos definidos em data/eventos.js; no máximo um por passo
function eventosAleatorios() {
    for (const ev of EVENTOS) {
        if (aleatorio() < ev.probabilidade) {
            logConsole(ev.texto, ev.tipo);
            ev.aplicar(state);
            return;
        }
    }
}

// Fecho do turno: contas do SNS e Liga. Devolve o relatório (a interface trata das mensagens).
function fecharTurno() {
    state.shiftRunning = false;
    state.shiftMinutes = 0;
    state.turnCount++;

    const rep = state.reputation;

    // --- RECEITA (financiamento do SNS) ---
    const receitaBase = ECONOMIA.financiamentoBase;
    const receitaAltas = state.turno.altas * ECONOMIA.receitaPorAlta;
    const receitaInt = state.turno.internados * ECONOMIA.receitaPorInternamento;
    const bonusRep = rep >= 70 ? Math.round((rep - 70) * ECONOMIA.bonusReputacao) : 0;
    const receitaTotal = receitaBase + receitaAltas + receitaInt + bonusRep;

    // --- CUSTOS ---
    const totalSalarios = state.staff.reduce((acc, s) => acc + s.salary, 0);
    const penalRep = rep < 70 ? Math.round((70 - rep) * ECONOMIA.penalizacaoReputacao) : 0;
    const multas = state.turno.criticosPerdidos * ECONOMIA.multaCriticoPerdido;
    const custosTotal = totalSalarios + penalRep + multas;

    const saldoTurno = receitaTotal - custosTotal;
    state.budget += saldoTurno;
    state.turno.receita = receitaTotal;
    state.turno.custos = custosTotal;

    // --- LIGA SNS ---
    const playerRank = state.league.find((l) => l.isPlayer);
    if (playerRank) {
        playerRank.turns++;
        playerRank.rep = Math.round(rep);
        playerRank.pts += Math.round(rep / 10);
        if (rep >= 80 && state.turno.criticosPerdidos === 0) playerRank.v++; // turno eficaz
    }

    return { receitaBase, receitaAltas, receitaInt, bonusRep, receitaTotal, totalSalarios, penalRep, multas, custosTotal, saldoTurno };
}
