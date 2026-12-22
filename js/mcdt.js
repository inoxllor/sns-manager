// --- CIRCUITO MCDT (motor sem DOM) ---
// Os doentes continuam agregados por sala; os pedidos de exame são registos operacionais,
// não processos clínicos individuais. Um pedido suspende o tratamento até à chegada do resultado.

const SALAS_MCDT = ['reanima', 'laranja', 'amarelo', 'verde'];

function estadoMCDT() {
    if (!state.mcdt || typeof state.mcdt !== 'object') {
        state.mcdt = {
            proximoId: 1,
            avaliados: 0,
            fila: [],
            emCurso: [],
            aguardam: { reanima: 0, laranja: 0, amarelo: 0, verde: 0 },
            resultados: Object.fromEntries(SALAS_MCDT.map((sala) => [sala, { laboratorio: 0, imagem: 0 }])),
            concluidos: 0,
        };
    }
    return state.mcdt;
}

function solicitarMCDT(sala) {
    if (!SALAS_MCDT.includes(sala)) return false;
    const cfg = MCDT.probabilidade[sala];
    const estado = estadoMCDT();
    // Sequência determinística: não consome aleatoriedade clínica global nem altera outros eventos.
    const sequencia = estado.avaliados++;
    const chave = state.turnCount * 7919 + state.shiftMinutes * 31 + sequencia * 17 + SALAS_MCDT.indexOf(sala) * 101;
    const sorteio = ((chave * 37) % 10000) / 10000;
    if (sorteio >= cfg) return false;
    const exame = (chave * 13) % 100 < 55 ? 'laboratorio' : 'imagem';
    estado.fila.push({
        id: estado.proximoId++,
        sala,
        exame,
        passosRestantes: MCDT.passos[exame],
        passosEspera: 0,
        alertaAtraso: false,
    });
    estado.aguardam[sala]++;
    return true;
}

function aguardamMCDT(sala) {
    return estadoMCDT().aguardam[sala] || 0;
}

function processarMCDT() {
    const estado = estadoMCDT();
    const tecnicos = pessoalDoSector('mcdt').length;

    // Sem técnico, o hospital recorre a processamento externo: mais lento, mas nunca bloqueia urgências.
    // A espera conta tanto na fila como durante o processamento; o alerta só é emitido uma vez.
    [...estado.fila, ...estado.emCurso].forEach((pedido) => {
        pedido.passosEspera = (pedido.passosEspera || 0) + 1;
        if (!pedido.alertaAtraso && pedido.passosEspera >= MCDT.limiarAtrasoPassos) {
            pedido.alertaAtraso = true;
            logConsole(
                `⚠️ MCDT atrasado: ${pedido.exame === 'laboratorio' ? 'Laboratório' : 'Imagiologia'} há ${pedido.passosEspera * 15} minutos na sala ${pedido.sala}.`,
                'warning',
            );
        }
    });

    const capacidade = tecnicos ? Math.max(1, Math.floor(tecnicos * fatorMCDT())) : 4;
    while (estado.emCurso.length < capacidade && estado.fila.length) {
        const pedido = estado.fila.shift();
        const acelerador = fatorMCDT();
        const obra = pedido.exame === 'laboratorio' ? state.upgrades.labFast : state.upgrades.rxDigital;
        pedido.passosRestantes = Math.max(1, Math.ceil(pedido.passosRestantes / acelerador) - (obra ? 1 : 0));
        if (!tecnicos) pedido.passosRestantes *= 2;
        estado.emCurso.push(pedido);
    }

    const concluidos = [];
    estado.emCurso.forEach((pedido) => {
        pedido.passosRestantes--;
        if (pedido.passosRestantes <= 0) concluidos.push(pedido);
    });
    if (!concluidos.length) return 0;

    estado.emCurso = estado.emCurso.filter((pedido) => pedido.passosRestantes > 0);
    concluidos.forEach((pedido) => {
        estado.aguardam[pedido.sala] = Math.max(0, estado.aguardam[pedido.sala] - 1);
        estado.resultados[pedido.sala][pedido.exame]++;
        estado.concluidos++;
    });
    const total = concluidos.length;
    logConsole(`🔬 MCDT: ${total} resultado(s) disponível(is); doentes libertados para tratamento.`, 'success');
    return total;
}

function consumirResultadoMCDT(sala) {
    const estado = estadoMCDT();
    const resultados = estado.resultados[sala];
    if (!resultados) return null;
    if (resultados.imagem > 0) {
        resultados.imagem--;
        return 'imagem';
    }
    if (resultados.laboratorio > 0) {
        resultados.laboratorio--;
        return 'laboratorio';
    }
    return null;
}
