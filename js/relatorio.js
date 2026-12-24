// --- ANÁLISE DO TURNO (motor sem DOM) ---
// medirTurno() observa cada passo de 15 minutos; analisarTurno() resume essas medições no fecho do turno.
// Só lê o estado do jogo: não sorteia nada nem altera a simulação. O ecrã está em js/relatorio-ui.js.
// Cada causa diz se é um facto medido ('medido') ou uma leitura provável dos dados ('provavel').

function medidasVazias() {
    const sala = () => ({
        doentes: 0, // soma dos doentes presentes em cada passo
        lotacao: 0, // soma da lotação em cada passo
        pico: 0,
        cheia: 0, // passos com a sala cheia (na triagem: com a fila acima do limiar)
        semEquipa: 0, // passos sem ninguém no sector
        equipa: 0, // soma dos profissionais presentes
        fadiga: 0, // soma da fadiga média da equipa presente
        cama: 0, // soma dos doentes só à espera de cama
        exame: 0, // soma dos doentes à espera de exame
        triados: 0, // só na triagem: já triados, à espera de lugar numa sala
        altas: 0,
        internados: 0,
        mortes: 0,
        erros: 0,
    });
    return {
        passos: 0,
        semFarmacia: 0,
        exames: { concluidosInicio: null, filaMax: 0, esperaMax: 0, semEquipa: 0 },
        sectores: Object.fromEntries(['triagem', ...SALAS].map((id) => [id, sala()])),
    };
}

// Conta um desfecho (altas, internados, mortes ou erros) no sector onde aconteceu
function contarDesfecho(sectorId, campo, n = 1) {
    const s = state.turno.medidas?.sectores?.[sectorId];
    if (s) s[campo] += n;
}

function medirTurno() {
    const m = state.turno.medidas;
    m.passos++;
    if (state.upgrades.pharmaStock <= 0) m.semFarmacia++;
    for (const [id, s] of Object.entries(m.sectores)) {
        const room = state.rooms[id];
        const doentes = room ? room.current : state.flow.admissao + state.flow.triagem;
        const equipa = pessoalDoSector(id);
        s.doentes += doentes;
        s.pico = Math.max(s.pico, doentes);
        s.equipa += equipa.length;
        if (equipa.length) s.fadiga += equipa.reduce((t, p) => t + p.fatigue, 0) / equipa.length;
        else s.semEquipa++;
        if (room) {
            s.lotacao += room.max;
            if (room.current >= room.max) s.cheia++;
            s.cama += aguardamCama(id);
            s.exame += aguardamMCDT(id);
        } else {
            s.triados += state.flow.triagem;
            if (doentes >= limiarFilaTriagem()) s.cheia++;
        }
    }
    const pedidos = [...state.mcdt.fila, ...state.mcdt.emCurso];
    m.exames.filaMax = Math.max(m.exames.filaMax, state.mcdt.fila.length);
    m.exames.esperaMax = Math.max(m.exames.esperaMax, ...pedidos.map((p) => (p.passosEspera || 0) * 15));
    if (!pessoalDoSector('mcdt').length) m.exames.semEquipa++;
}

// Indicadores de um sector no turno. O tempo é uma estimativa (doentes × minutos ÷ saídas);
// com menos de RELATORIO.amostraMinima saídas não serve para comparar turnos.
function resumoSector(id) {
    const m = state.turno.medidas;
    const s = m.sectores[id];
    const espera = state.turno.espera[id];
    const passos = m.passos || 1;
    const comEquipa = passos - s.semEquipa;
    return {
        id,
        tempo: tempoMedio(id),
        meta: TEMPO_META[id],
        saidas: espera.saidas,
        amostraPequena: espera.saidas < RELATORIO.amostraMinima,
        ocupacao: s.lotacao ? Math.round((s.doentes / s.lotacao) * 100) : null,
        pico: s.pico,
        pctCheia: Math.round((s.cheia / passos) * 100),
        pctSemEquipa: Math.round((s.semEquipa / passos) * 100),
        equipaMedia: Math.round((s.equipa / passos) * 10) / 10,
        fadiga: comEquipa ? Math.round(s.fadiga / comEquipa) : null,
        pctCama: s.doentes ? Math.round((s.cama / s.doentes) * 100) : 0,
        pctExame: s.doentes ? Math.round((s.exame / s.doentes) * 100) : 0,
        pctTriados: s.doentes ? Math.round((s.triados / s.doentes) * 100) : 0,
        entradas: id === 'triagem' ? state.turno.chegadas : state.turno.entradas[id],
        altas: s.altas,
        internados: s.internados,
        mortes: s.mortes,
        erros: s.erros,
    };
}

// Pressão de um sector: atraso face à meta, tempo cheio e mortes. O maior valor é o gargalo do turno.
function pressaoSector(s) {
    const p = RELATORIO.pesos;
    const atraso = s.tempo === null ? 0 : Math.min(p.atrasoMax, Math.max(0, s.tempo / s.meta - 1));
    return atraso * p.atraso + (s.pctCheia / 100) * p.cheia + s.mortes * p.morte;
}

// O que travou o sector, só com o que os dados mostram. Sem indícios, devolve uma lista vazia.
function causasDoSector(s, sectores) {
    const L = RELATORIO.limiares;
    const sec = SECTORS[s.id];
    const papel = PAPEL_POR_EXTENSO[sec.papelReq];
    const causas = [];
    const junta = (id, peso, certeza, texto, conselho) => causas.push({ id, peso, certeza, texto, conselho });
    // Quem já foi triado espera por lugar numa sala: aí o travão não é a equipa da triagem
    const travaNasSalas = s.pctTriados >= L.triados;
    if (travaNasSalas) {
        const cheia = [...sectores].sort((a, b) => b.ocupacao - a.ocupacao)[0];
        junta(
            'salas',
            90,
            'medido',
            `${s.pctTriados}% de quem esperava à entrada já estava triado e aguardava lugar numa sala.`,
            `Liberta lugares nas salas antes de reforçar a triagem. A mais cheia foi ${NOME_SECTOR_CURTO[cheia.id]} (${cheia.ocupacao}%).`,
        );
    }
    if (s.pctSemEquipa >= L.semEquipa)
        junta('equipa', 100 + s.pctSemEquipa, 'medido', `Esteve sem ${papel} ${s.pctSemEquipa}% do turno.`, 'Garante cobertura na escala.');
    if (s.pctCama >= L.cama)
        junta(
            'camas',
            s.pctCama,
            'medido',
            `${s.pctCama}% dos doentes na sala já só esperavam cama no internamento.`,
            state.upgrades.uicd ? 'Escolhe no Gabinete medidas que acelerem o internamento.' : 'A obra da UICD liberta mais camas.',
        );
    if (s.pctExame >= L.exame)
        junta(
            'exames',
            s.pctExame,
            'medido',
            `${s.pctExame}% dos doentes na sala esperavam por exames.`,
            'Reforça os técnicos ou o equipamento dos MCDT.',
        );
    const semFarmacia = Math.round((state.turno.medidas.semFarmacia / (state.turno.medidas.passos || 1)) * 100);
    if (s.id !== 'triagem' && semFarmacia >= L.semFarmacia)
        junta('farmacia', semFarmacia, 'medido', `A farmácia esteve esgotada ${semFarmacia}% do turno.`, 'Reabastece antes de acabar.');
    if (s.fadiga !== null && s.fadiga > OPERACAO.fadigaAviso)
        junta(
            'fadiga',
            s.fadiga / 2,
            'provavel',
            `A equipa trabalhou com fadiga média de ${s.fadiga}% e rende menos.`,
            'Roda a equipa e dá folgas.',
        );
    if (!travaNasSalas && s.pctSemEquipa < L.semEquipa && s.equipaMedia < sec.slots - 0.5)
        junta(
            'lugares',
            30,
            'provavel',
            `Teve em média ${s.equipaMedia.toLocaleString('pt-PT')} de ${sec.slots} lugares ocupados.`,
            `Mais um ${papel} aumenta o ritmo.`,
        );
    if (s.entradas - s.saidas >= L.porAtender)
        junta(
            'procura',
            20,
            'provavel',
            `Entraram ${s.entradas} doentes e saíram ${s.saidas}: a procura passou a capacidade.`,
            'Reforça a equipa ou o equipamento.',
        );
    return causas.sort((a, b) => b.peso - a.peso);
}

// Condições do turno eficaz da Liga (as mesmas de turnoEficaz) e contas positivas
function metasDoTurno(r) {
    const t = r.tempos.laranja;
    const rep = Math.round(state.reputation);
    return [
        { id: 'mortes', nome: 'Sem mortes', cumprido: state.turno.criticosPerdidos === 0, valor: `${state.turno.criticosPerdidos}` },
        {
            id: 'laranja',
            nome: `Laranjas até ${TEMPO_META.laranja} min`,
            cumprido: t === null || t <= TEMPO_META.laranja,
            valor: t === null ? 'sem saídas' : `${t} min`,
        },
        { id: 'reputacao', nome: `Reputação de ${LIGA.repEficaz}% ou mais`, cumprido: rep >= LIGA.repEficaz, valor: `${rep}%` },
        { id: 'saldo', nome: 'Contas positivas', cumprido: r.saldoTurno >= 0, valor: null },
    ];
}

function analisarTurno(r) {
    const t = state.turno;
    const m = t.medidas;
    const sectores = Object.keys(m.sectores).map(resumoSector);
    const pior = sectores.map((s) => ({ s, pressao: pressaoSector(s) })).sort((a, b) => b.pressao - a.pressao)[0];
    const atendidos = t.altas + t.internados;
    const metas = metasDoTurno(r);
    const falhadas = metas.filter((x) => !x.cumprido).length;
    return {
        // Um jogo antigo gravado a meio do turno só tem medições a partir do momento em que foi carregado
        farmacia: Math.round(state.upgrades.pharmaStock),
        parcial: m.passos * 15 < state.shiftDuration,
        resultado: falhadas === 0 ? 'bom' : falhadas === 1 && !t.criticosPerdidos ? 'razoavel' : 'dificil',
        metas,
        sectores,
        gargalo:
            pior.pressao >= RELATORIO.gargaloMinimo
                ? { id: pior.s.id, grave: pior.pressao >= RELATORIO.gargaloGrave, causas: causasDoSector(pior.s, sectores) }
                : null,
        eficiencia: {
            atendidos,
            chegadas: t.chegadas,
            porAtender: state.flow.admissao + state.flow.triagem + SALAS.reduce((n, id) => n + state.rooms[id].current, 0),
            custoPorDoente: atendidos ? Math.round(r.custosTotal / atendidos) : null,
            doentesPorProfissional: r.deServico ? Math.round((atendidos / r.deServico) * 10) / 10 : null,
        },
        exames: {
            concluidos: m.exames.concluidosInicio === null ? null : state.mcdt.concluidos - m.exames.concluidosInicio,
            filaMax: m.exames.filaMax,
            esperaMax: m.exames.esperaMax,
            pctSemEquipa: Math.round((m.exames.semEquipa / (m.passos || 1)) * 100),
        },
    };
}

// --- COMPARAÇÕES ---
// O dia e a noite têm procuras muito diferentes: um turno só se compara com os anteriores da mesma hora e do
// mesmo cenário. Com menos de RELATORIO.comparaveisMinimo não há comparação.
function turnosComparaveis() {
    const h = state.historico;
    const atual = h[h.length - 1];
    if (!atual) return [];
    return h.slice(0, -1).filter((r) => r.hora === atual.hora && (r.cenario || null) === (atual.cenario || null));
}

// Tempo de um registo do histórico, ou null se saiu gente a menos para a média ser fiável
function tempoFiavel(reg, id) {
    const n = reg.saidas?.[id];
    return typeof reg.tempos?.[id] === 'number' && n >= RELATORIO.amostraMinima ? reg.tempos[id] : null;
}

const CAMPOS_COMPARADOS = [
    'chegadas',
    'altas',
    'internados',
    'criticosPerdidos',
    'erros',
    'receita',
    'custos',
    'saldo',
    'reputacao',
    'fadiga',
];

function mediaDe(registos, valorDe) {
    const v = registos.map(valorDe).filter((x) => typeof x === 'number');
    return v.length >= RELATORIO.comparaveisMinimo ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

// { turnos, media: {campo}, tempos: {fila} } com a média dos últimos turnos comparáveis; null se não chegam
function habitualDoTurno() {
    const comp = turnosComparaveis().slice(-RELATORIO.comparaveisMaximo);
    if (comp.length < RELATORIO.comparaveisMinimo) return null;
    return {
        turnos: comp.length,
        media: Object.fromEntries(CAMPOS_COMPARADOS.map((k) => [k, mediaDe(comp, (r) => r[k])])),
        tempos: Object.fromEntries(['triagem', ...SALAS, 'cama'].map((k) => [k, mediaDe(comp, (r) => tempoFiavel(r, k))])),
    };
}

// Tendência: média dos últimos n turnos contra os n anteriores (n par: tantos dias como noites).
// null enquanto não houver 2n turnos seguidos no mesmo modo de jogo.
function tendenciasIndicadores() {
    const n = RELATORIO.janelaTendencia;
    const h = state.historico.slice(-2 * n);
    if (h.length < 2 * n || h.some((r) => (r.cenario || null) !== (h[0].cenario || null))) return null;
    const antes = h.slice(0, n);
    const agora = h.slice(n);
    return RELATORIO.tendencias
        .map((t) => {
            const valorDe = (r) => (t.tempo ? tempoFiavel(r, t.id) : r[t.id]);
            const a = mediaDe(antes, valorDe);
            const b = mediaDe(agora, valorDe);
            if (a === null || b === null) return null;
            const estavel = Math.abs(b - a) < t.margem;
            return { ...t, antes: a, agora: b, sentido: estavel ? 'estavel' : b > a === (t.melhor === 'mais') ? 'melhor' : 'pior' };
        })
        .filter(Boolean);
}

// Gargalos que se repetem nos últimos turnos analisados: [{ id, vezes }]
function gargalosRecorrentes() {
    const h = state.historico.slice(-2 * RELATORIO.janelaTendencia).filter((r) => r.gargalo !== undefined);
    const vezes = {};
    for (const r of h) if (r.gargalo) vezes[r.gargalo] = (vezes[r.gargalo] || 0) + 1;
    return {
        turnos: h.length,
        lista: Object.entries(vezes)
            .map(([id, n]) => ({ id, vezes: n }))
            .sort((a, b) => b.vezes - a.vezes),
    };
}

// Turno do jogo novo (o state é criado antes deste ficheiro carregar)
if (state.turno && !state.turno.medidas) state.turno.medidas = medidasVazias();
