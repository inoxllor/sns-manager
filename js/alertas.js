// --- ALERTAS OPERACIONAIS (motor sem DOM) ---
// alertasOperacionais() lê o estado e devolve um alerta por problema, do mais urgente para o menos:
//   { id, tipo, gravidade: 'critico' | 'grave' | 'aviso', titulo, detalhe, acoes: [{ tipo, alvo, rotulo }] }
// Não altera o estado nem decide nada pelo jogador: as ações abrem o sítio certo (js/alertas-ui.js).
const ORDEM_GRAVIDADE = { critico: 0, grave: 1, aviso: 2 };
const PAPEL_POR_EXTENSO = { medico: 'médico', enfermeiro: 'enfermeiro', tecnico: 'técnico', auxiliar: 'auxiliar' };

// Quem pode reforçar um sector agora: primeiro quem está de serviço sem sector, depois quem está num
// sector com folga (mais de uma pessoa ou pouca ocupação). null se não houver lugar ou ninguém.
function sugestaoReforco(sectorId) {
    const sec = SECTORS[sectorId];
    if (pessoalDoSector(sectorId).length >= sec.slots) return null;
    const candidatos = state.staff.filter(
        (p) => p.role === sec.papelReq && p.assignedSector !== sectorId && deServico(p) && p.fatigue <= ESCALA.baixaLimiar,
    );
    const livre = candidatos.find((p) => !p.assignedSector);
    if (livre) return { id: livre.id, nome: livre.name, de: null };
    const folga = candidatos
        .map((p) => {
            const room = state.rooms[p.assignedSector];
            return { p, carga: room?.max ? room.current / room.max : 1, colegas: pessoalDoSector(p.assignedSector).length - 1 };
        })
        // Nunca sugerir deixar a Reanimação sem médico
        .filter((c) => c.colegas > 0 || (c.p.assignedSector !== 'reanima' && c.carga <= ALERTAS.cargaParaCeder))
        .sort((a, b) => b.colegas - a.colegas || a.carga - b.carga)[0];
    return folga ? { id: folga.p.id, nome: folga.p.name, de: folga.p.assignedSector } : null;
}

function textoReforco(sectorId) {
    const s = sugestaoReforco(sectorId);
    if (s) return `${s.nome} pode reforçar${s.de ? ` (está em ${NOME_SECTOR_CURTO[s.de]}, com pouca carga)` : ' (está sem sector)'}.`;
    if (pessoalDoSector(sectorId).length >= SECTORS[sectorId].slots)
        return 'Equipa completa: ganha tempo com camas, equipamento ou exames.';
    return `Sem outro ${PAPEL_POR_EXTENSO[SECTORS[sectorId].papelReq]} disponível agora.`;
}

// Triagem: sem ninguém para reforçar, ainda se pode cortar as chegadas com um desvio de ambulâncias (js/rede.js)
function vizinhoParaDesvio() {
    return state.rede.vizinhos.filter((v) => podeDesviar(v).ok).sort((a, b) => a.carga - b.carga)[0] || null;
}

function conselhoTriagem() {
    const reforco = textoReforco('triagem');
    if (sugestaoReforco('triagem')) return reforco;
    const v = vizinhoParaDesvio();
    return `${reforco} ${v ? `Podes desviar ambulâncias para ${nomeVizinho(v.id)}.` : 'Reforça a escala ou contrata entre turnos.'}`;
}

const abrirSala = (sectorId, rotulo = 'Abrir a sala') => ({ tipo: 'sala', alvo: sectorId, rotulo });

// Um só alerta por sector, com a causa principal no título e as outras no detalhe
function alertaDoSector(sectorId) {
    if (!state.shiftRunning) return null; // entre turnos: alertaEscala()
    const op = estadoOperacional(sectorId);
    const sec = SECTORS[sectorId];
    const nome = NOME_SECTOR_CURTO[sectorId];
    if (!op.equipa.length) {
        return {
            id: `sector:${sectorId}`,
            tipo: 'equipa',
            gravidade: sectorId === 'reanima' ? 'critico' : 'grave',
            titulo: `${nome}: sem ${PAPEL_POR_EXTENSO[sec.papelReq]}`,
            detalhe: `${op.atual ? `${op.atual} doente(s) à espera. ` : ''}${textoReforco(sectorId)}`,
            acoes: [abrirSala(sectorId, 'Escolher quem reforça')],
        };
    }
    if (sectorId === 'triagem') {
        const limiar = limiarFilaTriagem();
        if (op.atual < limiar * ALERTAS.triagemAviso) return null;
        return {
            id: 'sector:triagem',
            tipo: 'triagem',
            gravidade: op.atual >= limiar * ALERTAS.triagemCritica ? 'critico' : op.atual >= limiar ? 'grave' : 'aviso',
            titulo: `Triagem: ${op.atual} doentes na fila`,
            detalhe: `A equipa tria ${capacidadeTriagem()} por 15 min. ${conselhoTriagem()}`,
            acoes: [abrirSala('triagem', 'Abrir a triagem')],
        };
    }
    if (!op.max) return null; // MCDT: tem alerta próprio

    const causas = [];
    const cheia = op.atual >= op.max;
    if (cheia) causas.push('sala cheia');
    else if (op.ocupacao >= OPERACAO.ocupacaoAviso) causas.push(`ocupação a ${Math.round(op.ocupacao * 100)}%`);
    if (op.tempo !== null && op.tempo > op.meta) causas.push(`tempo médio ${op.tempo} min (meta ${op.meta})`);
    if (!causas.length) return null;
    const grave = cheia || op.tempo > 2 * op.meta;
    return {
        id: `sector:${sectorId}`,
        tipo: 'sala',
        gravidade: cheia && sectorId === 'reanima' ? 'critico' : grave ? 'grave' : 'aviso',
        titulo: `${nome}: ${causas[0]}`,
        detalhe: `${causas[1] ? `Também ${causas[1]}. ` : ''}${op.esperaCama ? `${op.esperaCama} maca(s) ocupada(s) por quem espera cama. ` : ''}${textoReforco(sectorId)}`,
        acoes: [abrirSala(sectorId)],
    };
}

// Entre turnos: um só alerta com todos os sectores que têm horas sem ninguém no próximo turno. Com os
// tarefeiros automáticos o turno fica coberto e o problema é o custo; sem eles as salas ficam vazias.
function alertaEscala() {
    if (state.shiftRunning) return null;
    const buracos = Object.entries(buracosDoTurno());
    if (!buracos.length) return null;
    const auto = state.tarefeirosAuto;
    const totalHoras = buracos.reduce((t, [, horas]) => t + horas.length, 0);
    if (auto && totalHoras < ALERTAS.horasTarefeiroAviso) return null; // coberto e barato: não vale um alerta
    const lista = buracos.map(([id, horas]) => `${NOME_SECTOR_CURTO[id]} (${horas.length} h)`).join(', ');
    const semNinguem = [...new Set(buracos.map(([id]) => SECTORS[id].papelReq))].filter(
        (papel) => !state.staff.some((p) => p.role === papel && !p.tarefeiro && p.escala !== 'baixa'),
    );
    // Se falta alguém com esse papel, a escala não chega: contrata-se
    const acoes = semNinguem.map((papel) => ({ tipo: 'mercado', rotulo: `Contratar ${PAPEL_POR_EXTENSO[papel]}` }));
    if (buracos.some(([id]) => !semNinguem.includes(SECTORS[id].papelReq))) acoes.unshift({ tipo: 'escala', rotulo: 'Abrir a escala' });
    return {
        id: 'escala',
        tipo: 'equipa',
        gravidade: auto ? 'aviso' : 'grave',
        titulo: `Próximo turno: ${buracos.length === 1 ? '1 sector' : `${buracos.length} sectores`} com horas sem equipa`,
        detalhe: `${lista}. ${
            auto
                ? `Os tarefeiros cobrem estas horas por cerca de €${custoTarefeirosPrevisto().toLocaleString('pt-PT')}.`
                : 'Os tarefeiros automáticos estão desligados: ninguém cobre estas horas.'
        }`,
        acoes: acoes.slice(0, ALERTAS.maxAcoes),
    };
}

function alertaMCDT() {
    if (!state.shiftRunning) return null;
    const atraso = atrasoMCDT();
    if (!atraso) return null;
    return {
        id: 'mcdt',
        tipo: 'mcdt',
        gravidade: atraso.gravidade,
        titulo: `MCDT: ${atraso.texto}`,
        detalhe: `Os doentes ocupam a sala até ao resultado. ${textoReforco('mcdt')}`,
        acoes: [abrirSala('mcdt', 'Abrir os exames')],
    };
}

function alertaCamas() {
    if (!state.shiftRunning) return null;
    const salas = INTERNAMENTO.salas
        .map((id) => ({ id, n: aguardamCama(id), parte: aguardamCama(id) / state.rooms[id].max }))
        .filter((s) => s.n && s.parte >= OPERACAO.camaAviso)
        .sort((a, b) => b.parte - a.parte);
    if (!salas.length) return null;
    return {
        id: 'camas',
        tipo: 'camas',
        gravidade: salas[0].parte >= ALERTAS.camasGrave ? 'grave' : 'aviso',
        titulo: `Falta de camas: ${totalAguardamCama()} doente(s) à espera de internamento`,
        detalhe: `Ocupam macas em ${salas.map((s) => NOME_SECTOR_CURTO[s.id]).join(' e ')}.${state.upgrades.uicd ? '' : ' A obra da UICD liberta mais camas por hora.'}`,
        acoes: [abrirSala(salas[0].id, 'Ver camas e altas')],
    };
}

function alertaFadiga() {
    const cansados = state.staff
        .filter((p) => !p.tarefeiro && p.escala !== 'baixa' && p.fatigue > OPERACAO.fadigaAviso)
        .sort((a, b) => b.fatigue - a.fatigue);
    if (!cansados.length) return null;
    const nomes = cansados.slice(0, ALERTAS.maxAcoes).map((p) => `${p.name} (${Math.round(p.fatigue)}%)`);
    const resto = cansados.length - nomes.length;
    return {
        id: 'fadiga',
        tipo: 'fadiga',
        gravidade: cansados[0].fatigue > ESCALA.baixaLimiar ? 'grave' : 'aviso',
        titulo: cansados.length === 1 ? '1 profissional precisa de recuperar' : `${cansados.length} profissionais precisam de recuperar`,
        detalhe: `${nomes.join(', ')}${resto > 0 ? ` e mais ${resto}` : ''}. Sem sector, descansam; acima de ${ESCALA.baixaLimiar}% no fim do turno arriscam baixa.`,
        acoes: cansados.slice(0, ALERTAS.maxAcoes).map((p) => ({ tipo: 'ficha', alvo: p.id, rotulo: `Ver ${p.name}` })),
    };
}

function alertaIndisponiveis() {
    const baixas = state.staff.filter((p) => p.escala === 'baixa');
    if (!baixas.length) return null;
    return {
        id: 'baixas',
        tipo: 'baixas',
        gravidade: 'aviso',
        titulo: baixas.length === 1 ? `${baixas[0].name} está de baixa` : `${baixas.length} profissionais de baixa`,
        detalhe: `${baixas.map((p) => `${p.name}, ${PAPEL_POR_EXTENSO[p.role]}${p.assignedSector ? ` de ${NOME_SECTOR_CURTO[p.assignedSector]}` : ''}: volta dentro de ${p.baixaTurnos} turno(s)`).join('; ')}.`,
        acoes: baixas.slice(0, ALERTAS.maxAcoes).map((p) => ({ tipo: 'ficha', alvo: p.id, rotulo: `Ver ${p.name}` })),
    };
}

function alertaFarmacia() {
    const stock = Math.round(state.upgrades.pharmaStock);
    if (stock >= ALERTAS.farmaciaAviso) return null;
    return {
        id: 'farmacia',
        tipo: 'farmacia',
        gravidade: stock <= 0 ? 'grave' : 'aviso',
        titulo: stock <= 0 ? 'Farmácia esgotada' : `Farmácia: stock a ${stock}%`,
        detalhe: stock <= 0 ? 'As salas tratam mais devagar e erram mais.' : 'Esgotada, as salas tratam mais devagar e erram mais.',
        acoes: [{ tipo: 'farmacia', rotulo: `Reabastecer (€${FARMACIA.custoReabastecer.toLocaleString('pt-PT')})` }],
    };
}

function alertasOperacionais() {
    return [
        ...Object.keys(SECTORS).map(alertaDoSector),
        alertaEscala(),
        alertaCamas(),
        alertaMCDT(),
        alertaFadiga(),
        alertaIndisponiveis(),
        alertaFarmacia(),
    ]
        .filter(Boolean)
        .sort((a, b) => ORDEM_GRAVIDADE[a.gravidade] - ORDEM_GRAVIDADE[b.gravidade]);
}

// Alertas que o jogador ainda não viu neste turno: cada um conta uma vez, e outra só se piorar.
// Fica em state.turno.alertasVistos, por isso carregar um jogo não repete as notificações.
function alertasPorNotificar(alertas) {
    const vistos = state.turno.alertasVistos;
    return alertas.filter((a) => {
        const nivel = ORDEM_GRAVIDADE[a.gravidade];
        if (vistos[a.id] !== undefined && vistos[a.id] <= nivel) return false;
        vistos[a.id] = nivel;
        return true;
    });
}
