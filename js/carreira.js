// --- CARREIRA DO DIRETOR (sem DOM) ---
// O diretor tem prestígio, histórico de hospitais e prémios (CARREIRA em js/config.js, PREMIOS_CARREIRA em
// data/tutela.js). No fim de cada época: prémios, prestígio e propostas de outros hospitais. Aceitar uma proposta
// recomeça o jogo no hospital novo (equipa, liga, tutela e contas novas), mantendo o diretor e a carreira.

// Estado do jogo novo, guardado ao carregar (antes de qualquer turno), para recomeçar noutro hospital
const ESTADO_BASE_CARREIRA = JSON.stringify({ ...state, timerId: null });

function carreiraVazia(s = state) {
    return {
        prestigio: CARREIRA.prestigioInicial,
        turnosTotais: 0,
        hospitais: [{ id: s.hospitalId, nome: s.hospitalName, epocas: 0, turnos: 0, saida: null }],
        premios: [],
        propostas: [],
    };
}

function hospitalAtualCarreira() {
    const c = state.carreira;
    let h = c.hospitais[c.hospitais.length - 1];
    // Hospital escolhido no menu antes do primeiro turno: substitui a entrada vazia do hospital por omissão
    if (h && h.id !== state.hospitalId && h.turnos === 0 && !h.saida) c.hospitais.pop();
    h = c.hospitais[c.hospitais.length - 1];
    if (!h || h.id !== state.hospitalId) {
        h = { id: state.hospitalId, nome: state.hospitalName, epocas: 0, turnos: 0, saida: null };
        c.hospitais.push(h);
    }
    return h;
}

// Hospitais para propostas: dimensão acima (boa época), a mesma ou abaixo (despedimento); escolha pelo hash
function escolherPropostas(fim) {
    const dims = LIGA.dimensoes; // da maior para a menor
    const atual = hospitalPorId(state.hospitalId);
    const i = Math.max(0, dims.indexOf(atual?.dimensao));
    let alvo;
    if (fim.despedido) alvo = [dims[i], dims[Math.min(dims.length - 1, i + 1)]];
    else if (fim.cumpridos >= CARREIRA.propostasMinCumpridos) alvo = [dims[Math.max(0, i - 1)]];
    else return [];
    const opcoes = HOSPITAIS_SNS.filter((h) => alvo.includes(h.dimensao) && h.id !== state.hospitalId);
    if (!opcoes.length) return [];
    const ini = hashInteiro(state.carreira.turnosTotais * 31 + fim.epoca) % opcoes.length;
    const passo = 1 + (hashInteiro(fim.epoca * 7 + 3) % Math.max(1, opcoes.length - 1));
    const escolhidos = [];
    for (let k = 0; escolhidos.length < Math.min(CARREIRA.numPropostas, opcoes.length); k++) {
        const h = opcoes[(ini + k * passo) % opcoes.length];
        if (!escolhidos.includes(h)) escolhidos.push(h);
        if (k > opcoes.length * 2) break;
    }
    return escolhidos.map((h) => ({ id: h.id, nome: h.nome, dimensao: h.dimensao, regiao: h.regiao }));
}

// Fecho do turno (depois da tutela). Conta os turnos e, no fim da época, prémios, prestígio e propostas.
// Devolve { premios: [titulos], propostas: [nomes], prestigio } ou null fora do fim de época.
function processarCarreira(tutela) {
    const c = state.carreira;
    c.turnosTotais++;
    const h = hospitalAtualCarreira();
    h.turnos++;
    const fim = tutela?.fimDeEpoca;
    if (!fim) return null;
    h.epocas++;
    const premios = PREMIOS_CARREIRA.filter((p) => p.condicao(fim));
    premios.forEach((p) => {
        c.premios.push({ id: p.id, emoji: p.emoji, titulo: p.titulo, hospital: state.hospitalName, epoca: fim.epoca });
        logConsole(`${p.emoji} Prémio de carreira: ${p.titulo} (${state.hospitalName}, época ${fim.epoca}).`, 'success');
    });
    let delta = fim.cumpridos * CARREIRA.porCumprido + (fim.total - fim.cumpridos) * CARREIRA.porFalhado;
    delta += premios.length * CARREIRA.porPremio;
    if (fim.despedido) {
        delta += CARREIRA.despedimento;
        h.saida = 'despedido';
    }
    c.prestigio = Math.max(0, Math.min(100, c.prestigio + delta));
    c.propostas = escolherPropostas(fim);
    if (c.propostas.length) {
        logConsole(`📨 Propostas para dirigir: ${c.propostas.map((p) => p.nome).join(', ')}.`, 'success');
    }
    return { premios: premios.map((p) => p.titulo), propostas: c.propostas.map((p) => p.nome), prestigio: c.prestigio };
}

// Equipa inicial do hospital novo: os mesmos lugares de STAFF_INICIAL com pessoas novas (nomes e atributos pelo hash)
function equipaNovoHospital() {
    const g = GERADOR_CANDIDATOS;
    return JSON.parse(JSON.stringify(STAFF_INICIAL)).map((base) => {
        const id = state.pessoaSeq++;
        const papel = g.papeis[base.role];
        const feminino = hashInteiro(id * 3 + 1) % 2 === 0;
        const nomes = feminino ? g.nomesF : g.nomesM;
        const nome = `${nomes[hashInteiro(id * 5 + 1) % nomes.length]} ${g.apelidos[hashInteiro(id * 7 + 1) % g.apelidos.length]}`;
        const p = {
            ...base,
            id,
            name: `${feminino ? papel.prefixoF : papel.prefixoM} ${nome}`,
            avatarIdx: hashInteiro(id * 23) % NUM_AVATARES,
        };
        delete p.atributos;
        delete p.potencial;
        return garantirAtributos(p);
    });
}

// Aceita uma proposta: recomeça no hospital novo (só entre turnos). Devolve { ok, motivo?, hospital? }.
function aceitarProposta(id) {
    if (state.shiftRunning) return { ok: false, motivo: 'turno_a_decorrer' };
    const proposta = state.carreira.propostas.find((p) => p.id === id);
    if (!proposta) return { ok: false, motivo: 'sem_proposta' };
    mudarDeHospital(id);
    return { ok: true, hospital: state.hospitalName };
}

function mudarDeHospital(id) {
    const anterior = hospitalAtualCarreira();
    if (!anterior.saida) anterior.saida = 'saiu';
    const carreira = state.carreira;
    carreira.propostas = [];
    const manter = {
        directorName: state.directorName,
        selectedAvatar: state.selectedAvatar,
        theme: state.theme,
        autoAbrirFluxo: state.autoAbrirFluxo,
        speed: state.speed,
        presetsEscala: state.presetsEscala,
        tarefeirosAuto: state.tarefeirosAuto,
        carreira,
        calendario: { mesInicial: mesDoTurno() }, // o ano continua no hospital novo
        // Não se repetem no hospital novo as histórias que o diretor já conhece
        historias: { ...historiasVazio(state.historias.semente), vistas: historiasJaVistas() },
        pessoaSeq: state.pessoaSeq,
    };
    Object.assign(state, JSON.parse(ESTADO_BASE_CARREIRA), manter);
    const h = escolherHospital(id);
    state.budget = CARREIRA.orcamento[h.dimensao] || CARREIRA.orcamento.medio;
    state.staff = equipaNovoHospital();
    state.tutela = tutelaVazia();
    state.obras = obrasVazio();
    state.desafios = desafiosVazio(); // o reconhecimento é do hospital, não do diretor
    state.tutela.confianca = Math.min(100, Math.round(TUTELA.confiancaInicial + carreira.prestigio * CARREIRA.confiancaPorPrestigio));
    hospitalAtualCarreira();
    logConsole(`👔 ${state.directorName} assumiu a direção clínica de ${h.nome}.`, 'success');
}

// Carreira do jogo novo (o state é criado antes deste ficheiro carregar)
if (!state.carreira) state.carreira = carreiraVazia();
