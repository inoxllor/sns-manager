// --- ESCALAS E REFORÇOS (sem DOM) ---
// Quem trabalha em cada turno (serviço, folga, baixa), horas extra, tarefeiros e baixas por exaustão.
// Só quem está de serviço pode estar alocado; o salário paga-se por turno de serviço.

function estadoEscala(p) {
    return p.escala || 'servico';
}
function deServico(p) {
    return estadoEscala(p) === 'servico';
}

// Turnos de serviço nos últimos ESCALA.janela turnos (sem contar o atual)
function turnosRecentes(p) {
    return (p.servicoRecente || []).reduce((t, x) => t + x, 0);
}
// Este turno, se for trabalhado, já passa o limite e paga-se como horas extra
function emHorasExtra(p) {
    return turnosRecentes(p) >= ESCALA.limiteServico;
}

// Põe alguém de serviço ou de folga para o próximo turno (só entre turnos). Devolve true se mudou.
function definirEscala(staffId, novo) {
    if (state.shiftRunning) return false;
    const p = state.staff.find((s) => s.id === staffId);
    if (!p || p.tarefeiro || estadoEscala(p) === 'baixa' || !['servico', 'folga'].includes(novo)) return false;
    if (estadoEscala(p) === novo) return false;
    if (novo === 'folga') {
        p.sectorAnterior = p.assignedSector || p.sectorAnterior || null;
        p.assignedSector = null;
    } else {
        voltarAoSector(p);
    }
    p.escala = novo;
    return true;
}

// Quem volta ao serviço regressa ao sector onde estava, se houver lugar
function voltarAoSector(p) {
    const sec = p.sectorAnterior;
    if (sec && SECTORS[sec] && SECTORS[sec].papelReq === p.role && pessoalDoSector(sec).length < SECTORS[sec].slots) {
        p.assignedSector = sec;
    }
    p.sectorAnterior = null;
}

// Tarefeiro: entra já de serviço para o próximo turno e sai no fecho. Devolve o profissional ou null.
function contratarTarefeiro(role) {
    if (state.shiftRunning || !TAREFEIRO.custo[role]) return null;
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
        assignedSector: null,
        escala: 'servico',
        servicoRecente: [],
        tarefeiro: true,
    };
    state.staff.push(p);
    return p;
}
function dispensarTarefeiro(staffId) {
    if (state.shiftRunning) return false;
    const idx = state.staff.findIndex((s) => s.id === staffId && s.tarefeiro);
    if (idx === -1) return false;
    state.staff.splice(idx, 1);
    return true;
}

// Papéis exigidos por sector: quantos sectores precisam de pelo menos uma pessoa de cada papel
function sectoresPorPapel() {
    const n = {};
    Object.values(SECTORS).forEach((s) => {
        n[s.papelReq] = (n[s.papelReq] || 0) + 1;
    });
    return n;
}

// Escala automática (opção do jogador): folga a quem está cansado, sem deixar sectores vazios,
// volta ao serviço quem já descansou, e aloca quem está de serviço sem sector.
function aplicarEscalaAuto() {
    const minimo = sectoresPorPapel();
    const quadro = state.staff.filter((p) => !p.tarefeiro && estadoEscala(p) !== 'baixa');
    // Quem estava de folga volta (já recuperou toda a fadiga)
    for (const p of quadro.filter((q) => estadoEscala(q) === 'folga')) definirEscala(p.id, 'servico');
    // Folga aos mais cansados ou já em horas extra, se o papel continuar a cobrir todos os sectores
    const candidatos = quadro.filter((p) => p.fatigue >= ESCALA.autoFolgaFadiga || emHorasExtra(p)).sort((a, b) => b.fatigue - a.fatigue);
    for (const p of candidatos) {
        const mesmos = state.staff.filter((s) => s.role === p.role && deServico(s)).length;
        if (mesmos - 1 >= (minimo[p.role] || 0)) definirEscala(p.id, 'folga');
    }
    alocarLivres();
}

// Aloca quem está de serviço sem sector ao sector do seu papel com menos gente (e com lugar)
function alocarLivres() {
    state.staff
        .filter((p) => deServico(p) && !p.assignedSector)
        .forEach((p) => {
            const opcoes = Object.keys(SECTORS)
                .filter((id) => SECTORS[id].papelReq === p.role && pessoalDoSector(id).length < SECTORS[id].slots)
                .sort((a, b) => pessoalDoSector(a).length - pessoalDoSector(b).length);
            if (opcoes.length) p.assignedSector = opcoes[0];
        });
    // Sector vazio: vem alguém do mesmo papel de um sector com mais de uma pessoa ou, se não houver,
    // do sector menos prioritário (a ordem de SECTORS é a prioridade: Reanimação antes de Amarelos)
    const ordem = Object.keys(SECTORS);
    ordem.forEach((id, i) => {
        if (pessoalDoSector(id).length) return;
        const papel = SECTORS[id].papelReq;
        const mesmos = ordem.filter((o) => o !== id && SECTORS[o].papelReq === papel);
        const origem =
            mesmos.find((o) => pessoalDoSector(o).length > 1) ||
            mesmos.filter((o) => ordem.indexOf(o) > i && pessoalDoSector(o).length).pop();
        if (origem) pessoalDoSector(origem)[0].assignedSector = id;
    });
}

// Início do turno: aplica a escala automática e fixa quem trabalha neste turno
function iniciarEscalaDoTurno() {
    if (state.escalaAuto) aplicarEscalaAuto();
    state.staff.forEach((p) => {
        if (!deServico(p)) p.assignedSector = null;
        p.trabalhou = deServico(p);
    });
}

// Fecho do turno: salários de quem trabalhou (com horas extra), tarefeiros saem, baixas novas.
// Devolve { salarios, horasExtra, tarefeiros, baixasNovas, deServico }.
function fecharEscalaDoTurno() {
    const r = { salarios: 0, horasExtra: 0, tarefeiros: 0, baixasNovas: 0, deServico: 0 };
    const fSal = modificador('salarios');
    for (const p of state.staff) {
        const trabalhou = p.trabalhou !== false;
        if (trabalhou) {
            r.deServico++;
            const extra = !p.tarefeiro && emHorasExtra(p);
            const custo = p.salary * (extra ? ESCALA.fatorHorasExtra : 1) * fSal;
            r.salarios += custo;
            if (extra) r.horasExtra += custo - p.salary * fSal;
            if (p.tarefeiro) r.tarefeiros += custo;
        }
        if (!p.tarefeiro) {
            p.servicoRecente = [...(p.servicoRecente || []), trabalhou ? 1 : 0].slice(-ESCALA.janela);
        }
        // Baixas: quem está de baixa conta um turno; quem trabalhou exausto pode adoecer
        if (estadoEscala(p) === 'baixa') {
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

// Custo previsto do próximo turno em salários (para o ecrã de escalas)
function custoPrevistoTurno() {
    const fSal = modificador('salarios');
    return Math.round(
        state.staff
            .filter(deServico)
            .reduce((t, p) => t + p.salary * (!p.tarefeiro && emHorasExtra(p) ? ESCALA.fatorHorasExtra : 1) * fSal, 0),
    );
}
