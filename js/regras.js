// --- REGRAS DE CÁLCULO (sem DOM): alocação, ritmo de atendimento, capacidades ---
// Quem está no sector agora: alocado e a trabalhar nesta hora da escala semanal (js/escalas.js).
// A equipa habitual, presente ou não, é equipaDoSector.
function pessoalDoSector(sectorId) {
    return state.staff.filter((s) => s.assignedSector === sectorId && deServico(s));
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
// --- RECRUTAMENTO (regras de negócio, sem DOM) ---
// Custo único de recrutamento e integração; o salário continua a ser pago por turno.
function calcularCustoRecrutamento(p) {
    if (!p || !Number.isFinite(p.salary) || p.salary < 0 || !Number.isFinite(p.exp) || p.exp < 0) return null;
    return Math.round(p.salary * 3 + p.exp * 10);
}
// Contrata um candidato sem o alocar automaticamente. Devolve um resultado explícito para a interface.
// acordo (opcional, negociado em js/mercado.js): { salario, contrato }; sem acordo, salário pedido e sem termo.
function contratarDoMercado(id, acordo = null) {
    const indice = state.market.findIndex((c) => c.id === id);
    if (indice < 0) return { ok: false, motivo: 'candidato_indisponivel' };
    const candidato = acordo ? { ...state.market[indice], salary: acordo.salario } : state.market[indice];
    const custo = calcularCustoRecrutamento(candidato);
    if (custo === null) return { ok: false, motivo: 'dados_invalidos' };
    if (state.budget < custo) return { ok: false, motivo: 'orcamento_insuficiente', custo };

    const perks = (Array.isArray(candidato.perks) ? candidato.perks : []).filter((idPerk) => {
        const perk = PERKS[idPerk];
        return perk && Array.isArray(perk.papeis) && perk.papeis.includes(candidato.role);
    });
    const contratado = {
        ...candidato,
        perks: [...perks],
        fatigue: 0,
        assignedSector: null,
        escala: 'servico',
        semana: null, // entra na escala quando for alocado a um sector (alocarNoSector)
        horasRecentes: [],
        contratoAte: null, // sem termo; a termo: turno em que acaba (js/mercado.js)
    };
    delete contratado.observado;
    delete contratado.rejeicoes;
    const tipo = acordo && NEGOCIACAO.contratos[acordo.contrato];
    if (tipo?.semanas) contratado.contratoAte = state.turnCount + tipo.semanas * ESCALA.janela;
    state.budget -= custo;
    state.market.splice(indice, 1);
    state.staff.push(contratado);
    return { ok: true, profissional: contratado, custo };
}

function equipDoSector(sectorId) {
    return state.equipment.filter((e) => e.sector === sectorId);
}
function equipPorAlocar() {
    return state.equipment.filter((e) => !e.sector);
}
// Só o equipamento a funcionar tem efeito (o avariado fica parado um turno)
function equipAtivoDoSector(sectorId) {
    return equipDoSector(sectorId).filter((e) => !e.avariado);
}
// --- MARCAS DE EQUIPAMENTO (MARCAS_EQUIP em data/equipamentos.js) ---
function marcaDe(e) {
    return MARCAS_EQUIP[e.marca] || MARCAS_EQUIP.padrao;
}
function nomeEquipamento(e) {
    return `${EQUIP_CATALOG[e.tipo].nome} ${marcaDe(e).nome}`;
}
function precoEquipamento(tipo, marcaId) {
    return Math.round((EQUIP_CATALOG[tipo].custo * MARCAS_EQUIP[marcaId].preco) / 100) * 100;
}
// efeito: 'throughput', 'capacidade' (lugares inteiros) ou 'mcdt'
function efeitoEquipamento(e, efeito) {
    const valor = (EQUIP_CATALOG[e.tipo][efeito] || 0) * marcaDe(e).efeito;
    return efeito === 'capacidade' ? Math.round(valor) : valor;
}
function manutencaoEquipamento(e) {
    return Math.round(EQUIP_CATALOG[e.tipo].custo * marcaDe(e).manutencao);
}
function custoReparacao(tipo) {
    return Math.round(EQUIP_CATALOG[tipo].custo * EQUIPAMENTO.reparacao);
}
// Redução de 'fadiga' ou 'erros' no sector: conta só o melhor equipamento, para não se somarem dezenas
function reducaoMarca(sectorId, efeito) {
    return equipAtivoDoSector(sectorId).reduce((max, e) => Math.max(max, marcaDe(e)[efeito]), 0);
}
// Efeitos, vantagens e desvantagens de uma marca num tipo de equipamento, em texto (loja)
function perfilMarca(tipo, marcaId) {
    const marca = MARCAS_EQUIP[marcaId];
    const e = { tipo, marca: marcaId };
    const num = (v) => v.toLocaleString('pt-PT', { maximumFractionDigits: 2 });
    const pct = (v) => `${Math.round(v * 100)}%`;
    const efeitos = [];
    if (efeitoEquipamento(e, 'throughput')) efeitos.push(`Ritmo +${num(efeitoEquipamento(e, 'throughput'))}`);
    if (efeitoEquipamento(e, 'capacidade')) efeitos.push(`Lugares +${efeitoEquipamento(e, 'capacidade')}`);
    if (efeitoEquipamento(e, 'mcdt')) efeitos.push(`Diagnóstico +${pct(efeitoEquipamento(e, 'mcdt'))}`);
    const vantagens = [];
    const desvantagens = [];
    if (marca.preco < 1) vantagens.push(`Custa menos ${pct(1 - marca.preco)}`);
    if (marca.efeito > 1) vantagens.push(`Rende mais ${pct(marca.efeito - 1)}`);
    if (marca.erros) vantagens.push(`Menos ${pct(marca.erros)} de erros clínicos no sector`);
    if (marca.fadiga) vantagens.push(`Equipa do sector cansa-se menos ${pct(marca.fadiga)}`);
    if (!marca.avaria && !marca.manutencao) vantagens.push('Sem avarias nem manutenção');
    if (marca.preco > 1) desvantagens.push(`Custa mais ${pct(marca.preco - 1)}`);
    if (marca.efeito < 1) desvantagens.push(`Rende menos ${pct(1 - marca.efeito)}`);
    if (marca.avaria)
        desvantagens.push(
            `Avaria em ${pct(marca.avaria)} dos turnos: para um turno e custa €${custoReparacao(tipo).toLocaleString('pt-PT')}`,
        );
    if (marca.manutencao) desvantagens.push(`Manutenção €${manutencaoEquipamento(e).toLocaleString('pt-PT')} por turno`);
    return { efeitos, vantagens, desvantagens };
}
// Fim do turno: cobra a manutenção, repara o que esteve parado e sorteia avarias para o turno seguinte
function processarEquipamento() {
    let manutencao = 0;
    let reparacoes = 0;
    const avarias = [];
    state.equipment.forEach((e) => {
        manutencao += manutencaoEquipamento(e);
        if (e.avariado) {
            e.avariado = false;
            return;
        }
        const risco = marcaDe(e).avaria;
        if (!e.sector || !risco || aleatorio() >= risco) return;
        // Uma cama ocupada não avaria: tirava da sala um doente que lá está
        const sala = state.rooms[e.sector];
        const lugares = efeitoEquipamento(e, 'capacidade');
        if (lugares && sala && sala.current > sala.max - lugares) return;
        e.avariado = true;
        reparacoes += custoReparacao(e.tipo);
        avarias.push(nomeEquipamento(e));
        recalcularCapacidades(); // a cama seguinte já conta com menos estes lugares
        logConsole(`🔧 Avaria: ${nomeEquipamento(e)} (${SECTORS[e.sector].nome}) fica parado no próximo turno.`, 'warn');
    });
    recalcularCapacidades();
    return { manutencao, reparacoes, avarias, custo: manutencao + reparacoes };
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
// Qualidade clínica (experiência × técnica × especialidade × fadiga): pesa no ritmo e nos erros
function qualidadeProfissional(p, sectorId) {
    const esp = temAfinidade(p, sectorId) ? EXPERIENCIA.bonusEspecialidade : 1;
    return fatorExperiencia(p) * fatorAtributo(p, 'tecnica') * esp * fatorFadiga(p);
}
// Rendimento = qualidade × rapidez × moral × tutoria × efeito da estratégia de escala × perks de ritmo (percentuais)
function rendimentoProfissional(p, sectorId) {
    const perks = 1 + bonusPerkDe(p, 'ritmo', sectorId);
    return (
        qualidadeProfissional(p, sectorId) *
        fatorAtributo(p, 'rapidez') *
        fatorMoral(p) *
        fatorTutoria(p, sectorId) * // internos sem especialista no sector (js/internos.js)
        (FADIGA.ritmoEstrategia[estrategiaDe(p)] || 1) *
        perks
    );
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
    ritmo *= fatorEquipaSector(equipa); // trabalho em equipa (js/profissionais.js)
    equipAtivoDoSector(sectorId).forEach((e) => {
        ritmo += efeitoEquipamento(e, 'throughput');
    });
    if (state.chiefDoctorId && SECTORS[sectorId] && SECTORS[sectorId].papelReq === 'medico') ritmo *= 1.15;
    return ritmo * fatorObras('ritmo', sectorId) * modificador('ritmo', sectorId); // decisões do gabinete (contingência, greve, avarias)
}
// Doentes que a triagem classifica por passo (4 por enfermeiro com rendimento 1.0, mais perks de triagem)
function capacidadeTriagem() {
    const equipa = pessoalDoSector('triagem');
    if (!equipa.length) return 1;
    let cap = equipa.reduce((t, p) => t + (4 + bonusPerkDe(p, 'triagem', 'triagem')) * rendimentoProfissional(p, 'triagem'), 0);
    if (state.chiefNurseId) cap *= 1.2;
    cap *= fatorObras('ritmo', 'triagem') * modificador('ritmo', 'triagem');
    return Math.max(1, Math.round(cap));
}
// Fator de velocidade de diagnóstico global (MCDT): 1.0 = normal, >1 mais rápido
function fatorMCDT() {
    let f = 1.0;
    pessoalDoSector('mcdt').forEach((p) => {
        f += (0.1 + bonusPerkDe(p, 'mcdt', 'mcdt')) * rendimentoProfissional(p, 'mcdt');
    });
    equipAtivoDoSector('mcdt').forEach((e) => {
        f += efeitoEquipamento(e, 'mcdt');
    });
    // Obras feitas no MCDT (laboratório rápido, radiologia digital)
    Object.keys(OBRAS).forEach((id) => {
        if (state.upgrades[id]) f += OBRAS[id].mcdt;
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
    let p = (ERROS.base[sala] / (q * q)) * (1 - reducaoMarca(sala, 'erros'));
    if (state.upgrades.pharmaStock <= 0) p *= FARMACIA.erroSemStock;
    return Math.min(0.5, p);
}

// Recalcula a lotação das salas (base + camas de observação alocadas)
function recalcularCapacidades() {
    SALAS.forEach((sala) => {
        const sectorId = sala;
        let extra = 0;
        equipAtivoDoSector(sectorId).forEach((e) => {
            extra += efeitoEquipamento(e, 'capacidade');
        });
        state.rooms[sala].max = ROOM_BASE[sala] + extra + lugaresObras(sala);
        if (state.rooms[sala].current > state.rooms[sala].max) state.rooms[sala].current = state.rooms[sala].max;
        // Quem espera cama nunca é mais do que os doentes na sala
        const ag = state.internamento?.aguardam;
        if (ag && ag[sala] > state.rooms[sala].current) ag[sala] = state.rooms[sala].current;
    });
}

// --- ESTADO OPERACIONAL DE CADA SECTOR (o mapa tático desenha-o; sem DOM) ---
// Ocupação, equipa, tempo face à meta e alertas ({ gravidade: 'grave'|'aviso', texto }).
function estadoOperacional(sectorId) {
    const sec = SECTORS[sectorId];
    const equipa = pessoalDoSector(sectorId);
    const room = sec.sala ? state.rooms[sec.sala] : null;
    const atual = room ? room.current : sectorId === 'triagem' ? state.flow.admissao + state.flow.triagem : 0;
    const max = room ? room.max : null;
    const ocupacao = max ? atual / max : null;
    const fadigaMedia = equipa.length ? Math.round(equipa.reduce((t, p) => t + p.fatigue, 0) / equipa.length) : 0;
    const fila = sec.sala || sectorId === 'triagem' ? sec.sala || 'triagem' : null;
    const tempo = fila ? tempoMedio(fila) : null;
    const meta = fila ? TEMPO_META[fila] : null;
    const alertas = [];
    if (!equipa.length) alertas.push({ gravidade: 'grave', texto: `Sem ${sec.papelReq} no sector` });
    if (ocupacao !== null && ocupacao >= 1) alertas.push({ gravidade: 'grave', texto: 'Sala cheia' });
    else if (ocupacao !== null && ocupacao >= OPERACAO.ocupacaoAviso)
        alertas.push({ gravidade: 'aviso', texto: `Ocupação a ${Math.round(ocupacao * 100)}%` });
    if (tempo !== null && meta && tempo > 2 * meta) alertas.push({ gravidade: 'grave', texto: `Tempo ${tempo} min (meta ${meta})` });
    else if (tempo !== null && meta && tempo > meta) alertas.push({ gravidade: 'aviso', texto: `Tempo ${tempo} min (meta ${meta})` });
    const esperaCama = room ? state.internamento.aguardam[sectorId] || 0 : 0;
    if (esperaCama && max && esperaCama >= max * OPERACAO.camaAviso)
        alertas.push({ gravidade: 'aviso', texto: `${esperaCama} doente(s) à espera de cama de internamento` });
    // Os mesmos limites dos alertas da urgência: o painel da sala não pode dizer "sem alertas" quando há um
    if (sectorId === 'triagem') {
        const limiar = limiarFilaTriagem();
        if (atual >= limiar * ALERTAS.triagemAviso)
            alertas.push({ gravidade: atual >= limiar ? 'grave' : 'aviso', texto: `${atual} doentes na fila (limiar ${limiar})` });
    }
    if (sectorId === 'mcdt') {
        const atraso = atrasoMCDT();
        if (atraso) alertas.push({ gravidade: atraso.gravidade, texto: atraso.texto });
    }
    if (fadigaMedia > OPERACAO.fadigaAviso) alertas.push({ gravidade: 'aviso', texto: `Equipa com fadiga média de ${fadigaMedia}%` });
    equipa
        .filter((p) => p.fatigue > ESCALA.baixaLimiar)
        .forEach((p) => {
            alertas.push({ gravidade: 'aviso', texto: `${p.name}: risco de baixa (fadiga ${Math.round(p.fatigue)}%)` });
        });
    const gravidade = alertas.some((a) => a.gravidade === 'grave') ? 'grave' : alertas.length ? 'aviso' : null;
    return {
        sectorId,
        atual,
        max,
        ocupacao,
        esperaCama,
        equipa,
        fadigaMedia,
        ritmo: ritmoAtendimento(sectorId),
        tempo,
        meta,
        alertas,
        gravidade,
    };
}

// Obra no MCDT: paga uma vez e fica para sempre. Devolve true se foi feita.
function comprarObra(id) {
    const obra = OBRAS[id];
    if (!obra || state.upgrades[id] || state.budget < obra.custo) return false;
    state.budget -= obra.custo;
    state.upgrades[id] = true;
    logConsole(`🏗️ Obra concluída: ${obra.nome} (−€${obra.custo.toLocaleString('pt-PT')}). MCDT mais rápido.`, 'success');
    return true;
}

// --- GARGALO DOMINANTE (cartão sempre visível na interface) ---
// Carga de um sector: 1 = no limite. Conta a ocupação da sala, o tempo médio face à meta,
// a fila da triagem (passos de 15 min para a escoar ao ritmo atual), a fadiga face ao limiar
// de baixa e a falta de equipa. O fator maior é o que limita o sector.
function cargaDoSector(sectorId) {
    const op = estadoOperacional(sectorId);
    const sec = SECTORS[sectorId];
    const fatores = [];
    if (sectorId === 'triagem') {
        const cap = capacidadeTriagem();
        fatores.push({ carga: op.atual / cap, texto: `${op.atual} doente(s) na fila, ${cap} triados por 15 min` });
    } else if (op.max) {
        const cama = op.esperaCama ? `, ${op.esperaCama} à espera de cama` : '';
        fatores.push({ carga: op.ocupacao, texto: `ocupação ${Math.round(op.ocupacao * 100)}% (${op.atual}/${op.max}${cama})` });
    }
    if (op.tempo !== null && op.meta) fatores.push({ carga: op.tempo / op.meta, texto: `tempo médio ${op.tempo} min (meta ${op.meta})` });
    if (op.equipa.length) {
        fatores.push({ carga: op.fadigaMedia / ESCALA.baixaLimiar, texto: `equipa com fadiga média de ${op.fadigaMedia}%` });
    } else {
        fatores.push({ carga: GARGALO.cargaSemEquipa, texto: `sem ${sec.papelReq} no sector` });
    }
    const pior = fatores.reduce((a, b) => (b.carga > a.carga ? b : a), { carga: 0, texto: 'sem carga' });
    const carga = Math.round(pior.carga * 100) / 100;
    return {
        sectorId,
        nome: sec.nome,
        papel: sec.papelReq,
        equipa: op.equipa.length,
        carga,
        motivo: pior.texto,
        minutosAteCheio: minutosAteEncher(sectorId),
        gravidade: carga >= 1 ? 'grave' : carga >= GARGALO.cargaAviso ? 'aviso' : null,
    };
}

// Minutos até a sala encher ao ritmo líquido deste turno (entradas − saídas por passo de 15 min).
// 0 se já está cheia; null se não é uma sala, se ainda não há dados ou se a sala está a esvaziar.
function minutosAteEncher(sectorId) {
    const room = state.rooms[sectorId];
    if (!room?.max) return null;
    if (room.current >= room.max) return 0;
    const passos = state.shiftMinutes / 15;
    const entradas = state.turno.entradas?.[sectorId];
    if (!state.shiftRunning || passos < 1 || entradas === undefined) return null;
    const liquido = (entradas - state.turno.espera[sectorId].saidas) / passos;
    if (liquido <= 0) return null;
    return Math.ceil((room.max - room.current) / liquido) * 15;
}

const TABS_META_GESTAO = ['gabinete', 'lideranca', 'mercado'];

function tabBloqueadaDuranteTurno(tabId, turnoAtivo = state.shiftRunning) {
    return turnoAtivo && TABS_META_GESTAO.includes(tabId);
}

function sistemaDesbloqueado(id) {
    return Array.isArray(state.progressao?.desbloqueados) && state.progressao.desbloqueados.includes(id);
}

// Atualiza a progressão no fecho do turno. Uma morte reinicia a sequência, sem retirar desbloqueios conquistados.
function atualizarProgressaoTurno() {
    if (!state.progressao || typeof state.progressao !== 'object') state.progressao = { turnosSeguros: 0, desbloqueados: [] };
    if (!Array.isArray(state.progressao.desbloqueados)) state.progressao.desbloqueados = [];
    if (typeof state.progressao.turnosSeguros !== 'number') state.progressao.turnosSeguros = 0;
    state.progressao.turnosSeguros = (state.turno.reanimaPerdidos || 0) > 0 ? 0 : state.progressao.turnosSeguros + 1;
    Object.entries(PROGRESSAO.desbloqueios).forEach(([id, limiar]) => {
        if (state.progressao.turnosSeguros >= limiar && !sistemaDesbloqueado(id)) {
            state.progressao.desbloqueados.push(id);
            logConsole(`🔓 Novo sistema desbloqueado: ${NOME_SISTEMA[id]}.`, 'success');
        }
    });
    return { turnosSeguros: state.progressao.turnosSeguros, desbloqueados: [...state.progressao.desbloqueados] };
}

// Fase do turno para os controlos e o indicador do cabeçalho: 'parado', 'curso', 'pausa' ou 'prorrogacao'.
function faseDoTurno(s = state) {
    if (!s.shiftRunning) return 'parado';
    if (s.pausado) return 'pausa';
    return s.shiftMinutes >= s.shiftDuration ? 'prorrogacao' : 'curso';
}

// Doentes por triar a partir dos quais a fila é um problema grave (dois passos de triagem, no mínimo 8)
function limiarFilaTriagem() {
    return Math.max(8, capacidadeTriagem() * 2);
}

// Exames à espera há mais do que o limite: quantos, a maior espera (minutos) e a gravidade. null se não houver.
function atrasoMCDT() {
    const atrasados = [...state.mcdt.fila, ...state.mcdt.emCurso].filter((p) => p.alertaAtraso);
    if (!atrasados.length) return null;
    const espera = Math.max(...atrasados.map((p) => p.passosEspera)) * 15;
    const n = atrasados.length;
    return {
        espera,
        gravidade: espera >= ALERTAS.mcdtGraveMin ? 'grave' : 'aviso',
        texto: `${n} ${n === 1 ? 'exame atrasado' : 'exames atrasados'} (até ${textoDuracao(espera)})`,
    };
}

function textoDuracao(min) {
    return min >= 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : `${min} min`;
}

function diagnosticoPausaInteligente() {
    const reanimacao = state.rooms.reanima;
    if (reanimacao.current >= reanimacao.max && reanimacao.max > 0) {
        return {
            zona: 'reanima',
            motivo: 'Reanimação atingiu 100% de ocupação.',
            acao: `Libertar capacidade na Reanimação. ${textoReforco('reanima')}`,
        };
    }
    const filaTriagem = state.flow.admissao + state.flow.triagem;
    const limiarTriagem = limiarFilaTriagem();
    if (filaTriagem >= limiarTriagem) {
        return {
            zona: 'triagem',
            motivo: `Fila de triagem atingiu ${filaTriagem} doentes (limiar ${limiarTriagem}).`,
            acao: conselhoTriagem(), // js/alertas.js: só sugere quem pode mesmo ir
        };
    }
    return null;
}

// O sector com mais carga entre a triagem e as salas (o MCDT entra só se ficar sem técnico).
function gargaloDominante() {
    const ids = ['triagem', ...SALAS];
    if (!pessoalDoSector('mcdt').length) ids.push('mcdt');
    return ids.map(cargaDoSector).reduce((a, b) => (b.carga > a.carga ? b : a));
}
