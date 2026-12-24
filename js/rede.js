// --- REDE REGIONAL (motor sem DOM): três hospitais vizinhos que se lembram de como foram tratados ---
// Durante o turno pode-se pedir-lhes que recebam ambulâncias ou doentes à espera de cama. Entre turnos são eles que pedem
// (data/rede.js). A relação (0 a 100) decide se aceitam. Sorteios com sorteioHistoria(): não gastam aleatorio().

// Os vizinhos são os rivais da liga mais próximos: a mesma região primeiro. Determinístico.
function criarRede(idHospital) {
    const daqui = hospitalPorId(idHospital) || hospitalPorId(HOSPITAL_INICIAL);
    const perto = (id) => (hospitalPorId(id)?.regiao === daqui.regiao ? 0 : 1);
    const vizinhos = montarLiga(daqui.id)
        .filter((h) => !h.isPlayer)
        .sort((a, b) => perto(a.id) - perto(b.id)) // a ordenação é estável: entre iguais fica a da liga
        .slice(0, REDE.cargasIniciais.length)
        .map((h, i) => ({ id: h.id, relacao: REDE.relacaoInicial, carga: REDE.cargasIniciais[i], memoria: [] }));
    return { vizinhos, pedido: null, ultimoPedido: -99, desvio: null, desvios: 0, transferidos: 0 };
}

function vizinhoPorId(id) {
    return state.rede.vizinhos.find((v) => v.id === id);
}

function nomeVizinho(id) {
    return hospitalPorId(id)?.nome || 'Hospital vizinho';
}

// Muda a relação e guarda o motivo na memória do vizinho (a mais recente primeiro)
function mudarRelacao(v, valor, motivo) {
    v.relacao = Math.min(100, Math.max(0, v.relacao + valor));
    if (!motivo) return;
    v.memoria.unshift({ turno: state.turnCount + (state.shiftRunning ? 1 : 0), texto: motivo, valor });
    v.memoria.length = Math.min(v.memoria.length, REDE.maxMemoria);
}

// Quantos doentes à espera de cama o vizinho aceita agora: depende das vagas dele e da relação
function vagasNoVizinho(v) {
    if (v.relacao < REDE.transferir.relacaoMinima) return 0;
    return Math.min(REDE.transferir.maximo, Math.max(0, Math.floor((100 - v.carga) / REDE.transferir.cargaPorDoente)));
}

// { ok } ou { ok: false, motivo }
function podeDesviar(v) {
    if (!state.shiftRunning) return { ok: false, motivo: 'fora_do_turno' };
    if (state.rede.desvio) return { ok: false, motivo: 'em_curso' };
    if (state.rede.desvios >= REDE.desvio.porTurno) return { ok: false, motivo: 'limite' };
    if (v.relacao < REDE.desvio.relacaoMinima) return { ok: false, motivo: 'relacao' };
    if (v.carga > REDE.desvio.cargaMaxima) return { ok: false, motivo: 'cheio' };
    return { ok: true };
}

function desviarAmbulancias(id) {
    const v = vizinhoPorId(id);
    if (!v) return { ok: false, motivo: 'invalido' };
    const pode = podeDesviar(v);
    if (!pode.ok) return pode;
    state.rede.desvio = { id, ate: state.shiftMinutes + REDE.desvio.minutos };
    state.rede.desvios++;
    v.carga = Math.min(100, v.carga + REDE.desvio.carga);
    mudarRelacao(v, REDE.desvio.relacao, 'Desviaste ambulâncias para eles');
    logConsole(`🚑 ${nomeVizinho(id)} recebe parte das tuas ambulâncias durante ${REDE.desvio.minutos / 60} horas.`, 'success');
    return { ok: true };
}

// Afluência do passo: menor enquanto dura o desvio
function fatorRede() {
    const { desvio } = state.rede;
    if (!desvio) return 1;
    if (state.shiftMinutes > desvio.ate) {
        logConsole(`🚑 Acabou o desvio de ambulâncias para ${nomeVizinho(desvio.id)}.`, 'warn');
        state.rede.desvio = null;
        return 1;
    }
    return REDE.desvio.afluencia;
}

function podeTransferir(v) {
    if (!state.shiftRunning) return { ok: false, motivo: 'fora_do_turno' };
    if (v.relacao < REDE.transferir.relacaoMinima) return { ok: false, motivo: 'relacao' };
    if (totalAguardamCama() === 0) return { ok: false, motivo: 'ninguem' };
    const n = Math.min(vagasNoVizinho(v), totalAguardamCama());
    return n > 0 ? { ok: true, n } : { ok: false, motivo: 'cheio' };
}

// Leva para o vizinho os doentes à espera de cama que lá couberem, por prioridade. Liberta as macas.
function transferirDoentes(id) {
    const v = vizinhoPorId(id);
    if (!v) return { ok: false, motivo: 'invalido' };
    const pode = podeTransferir(v);
    if (!pode.ok) return pode;
    let faltam = pode.n;
    for (const sala of INTERNAMENTO.salas) {
        const n = Math.min(faltam, aguardamCama(sala));
        state.internamento.aguardam[sala] -= n;
        state.rooms[sala].current -= n;
        state.turno.espera[sala].saidas += n;
        state.turno.espera.cama.saidas += n;
        faltam -= n;
    }
    const custo = pode.n * REDE.transferir.custo;
    state.budget -= custo;
    state.rede.transferidos += pode.n;
    v.carga = Math.min(100, v.carga + pode.n * REDE.transferir.cargaPorDoente);
    mudarRelacao(v, pode.n * REDE.transferir.relacao, `Mandaste-lhes ${pode.n === 1 ? 'um doente' : `${pode.n} doentes`} sem cama`);
    logConsole(`🚑 ${pode.n} doente(s) à espera de cama seguem para ${nomeVizinho(id)} (−€${custo.toLocaleString('pt-PT')}).`, 'success');
    return { ok: true, n: pode.n, custo };
}

function definicaoPedidoRede(id) {
    return PEDIDOS_REDE.find((p) => p.id === id);
}

// Resposta ao pedido de um vizinho. automatico: ficou sem resposta e o vizinho leva a mal, mas menos do que um não.
function responderPedidoRede(aceita, automatico = false) {
    const p = state.rede.pedido;
    const def = p && definicaoPedidoRede(p.id);
    const v = p && vizinhoPorId(p.vizinho);
    state.rede.pedido = null;
    if (!def || !v) return false;
    if (aceita) {
        aplicarEfeitos(def.aceitar, `rede:${v.id}`);
        mudarRelacao(v, REDE.pedido.aceitar, def.memoria.sim);
    } else if (automatico) mudarRelacao(v, REDE.pedido.semResposta, 'Não respondeste a um pedido deles');
    else mudarRelacao(v, REDE.pedido.recusar, def.memoria.nao);
    logConsole(
        `🤝 ${nomeVizinho(v.id)}: ${v.memoria[0].texto.toLowerCase()} (relação ${Math.round(v.relacao)}).`,
        aceita ? 'success' : 'warn',
    );
    return true;
}

// Fecho do turno, depois do gabinete. Devolve o resumo para o relatório.
function processarRede() {
    const r = state.rede;
    const resumo = { desvios: r.desvios, transferidos: r.transferidos, gestos: [], pedido: null };
    Object.assign(r, { desvio: null, desvios: 0, transferidos: 0 });
    if (r.pedido) responderPedidoRede(false, true);
    for (const v of r.vizinhos) {
        // A relação volta devagar ao normal e a carga varia de turno para turno
        v.relacao += Math.sign(REDE.relacaoInicial - v.relacao) * Math.min(REDE.recuperacao, Math.abs(REDE.relacaoInicial - v.relacao));
        const [min, max] = REDE.carga;
        v.carga = Math.round((v.carga + min + sorteioHistoria() * (max - min)) / 2);
    }
    // Nos cenários os vizinhos não pedem nem fazem gestos: todos jogam o mesmo desafio
    if (cenarioAtivo()) return resumo;
    for (const v of r.vizinhos) {
        const tipo = v.relacao <= REDE.gesto.ma ? 'ma' : v.relacao >= REDE.gesto.boa ? 'boa' : null;
        if (!tipo || resumo.gestos.length || sorteioHistoria() >= REDE.gesto.probabilidade) continue;
        aplicarEfeitos(GESTOS_REDE[tipo].efeitos, `rede:${v.id}`);
        const texto = `${nomeVizinho(v.id)} ${GESTOS_REDE[tipo].texto}`;
        resumo.gestos.push(texto);
        logConsole(`🤝 ${texto}`, tipo === 'boa' ? 'success' : 'warn');
    }
    if (state.turnCount >= REDE.pedido.primeiroTurno && state.turnCount - r.ultimoPedido >= REDE.pedido.intervalo) {
        if (sorteioHistoria() < REDE.pedido.probabilidade) {
            const v = r.vizinhos[Math.floor(sorteioHistoria() * r.vizinhos.length)];
            const def = PEDIDOS_REDE[Math.floor(sorteioHistoria() * PEDIDOS_REDE.length)];
            r.pedido = { id: def.id, vizinho: v.id };
            r.ultimoPedido = state.turnCount;
            resumo.pedido = nomeVizinho(v.id);
            logConsole(`🤝 ${resumo.pedido} fez um pedido à rede regional. Responde no Gabinete.`, 'warn');
        }
    }
    return resumo;
}

// O state é criado antes deste ficheiro carregar
if (!state.rede) state.rede = criarRede(state.hospitalId);
