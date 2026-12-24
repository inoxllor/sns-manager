// --- MOTOR DE SIMULAÇÃO (sem DOM) ---
// Funções que alteram o estado num passo de 15 minutos e no fecho do turno.
// Só comunicam com a interface através de logConsole() e mostrarToast(),
// que os testes substituem. A aleatoriedade passa por aleatorio() (js/rng.js).

// Reinicia os contadores no início de um turno (usado pelo browser e pelos testes)
function prepararTurno() {
    iniciarEscalaDoTurno(); // antes de o turno arrancar: a escala só muda entre turnos
    marcarHistoriaDoTurno(); // js/historias.js
    epocasDoTurno().forEach((e) => {
        logConsole(`${e.emoji} ${e.nome}: ${e.texto}`, 'warn'); // js/calendario.js
    });
    objetivosDoTurno(); // js/desafios.js: as propostas fecham antes de o turno arrancar
    state.shiftRunning = true;
    const previsaoMax = preverAfluencia().max;
    state.turno = turnoVazio();
    state.turno.previsaoMax = previsaoMax;
    state.turno.medidas.exames.concluidosInicio = state.mcdt.concluidos;
    state.avisouProrrogacao = false;
    recalcularCapacidades();
}

// Contadores de um turno novo. espera: minutos acumulados e saídas por fila (tempos médios por cor).
// entradas: doentes colocados em cada sala neste turno (ritmo de enchimento, gargaloDominante em js/regras.js).
function turnoVazio() {
    const espera = {};
    ['triagem', ...SALAS, 'cama'].forEach((k) => {
        espera[k] = { minutos: 0, saidas: 0 };
    });
    const entradas = Object.fromEntries(SALAS.map((k) => [k, 0]));
    return {
        altas: 0,
        internados: 0,
        criticosPerdidos: 0,
        reanimaPerdidos: 0,
        eventosAdversos: 0,
        receita: 0,
        custos: 0,
        chegadas: 0,
        previsaoMax: null, // chegadas esperadas no máximo; acima disso o turno é excecional (js/desafios.js)
        externos: 0, // acidentes e outros eventos que o diretor não controla
        pausaInteligenteDisparada: false,
        desfechosAvisados: {},
        alertasVistos: {},
        espera,
        entradas,
        medidas: medidasVazias(), // js/relatorio.js
    };
}

// Tempo médio (minutos) desde a entrada na fila até sair, neste turno: lei de Little
// Nas salas conta até à decisão (alta ou internamento); 'cama' é a espera por vaga de internamento.
// (doentes × minutos acumulados ÷ saídas). null enquanto ninguém saiu.
function tempoMedio(fila) {
    const e = state.turno.espera?.[fila];
    if (!e || e.saidas === 0) return null;
    return Math.round(e.minutos / e.saidas);
}
function temposMedios() {
    const t = {};
    ['triagem', ...SALAS, 'cama'].forEach((k) => {
        t[k] = tempoMedio(k);
    });
    return t;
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
        processarCenario();
        processarHistorias();
        eventosAleatorios();
    }
    processarMCDT();
    processarAtendimento();
    processarRiscoClinico();
    processarInternamento();
    acumularEspera();
    medirTurno(); // só observa, para o relatório (js/relatorio.js)
    processarFadiga(!tempoEsgotado); // na prorrogação a fadiga conta, mas as horas pagas são as da escala
    avisarRiscoBaixa();
}

// Cada doente que está numa fila soma 15 minutos de espera nesse passo
function acumularEspera() {
    const e = state.turno.espera;
    e.triagem.minutos += (state.flow.admissao + state.flow.triagem) * 15;
    SALAS.forEach((sala) => {
        e[sala].minutos += state.rooms[sala].current * 15;
    });
    e.cama.minutos += totalAguardamCama() * 15;
}

// O turno só fecha quando o tempo acabou e Reanimação e Laranja estão livres
// (os Laranjas já estabilizados à espera de cama não seguram o turno)
function criticosPorEstabilizar() {
    return state.rooms.reanima.current > 0 || state.rooms.laranja.current - aguardamCama('laranja') > 0;
}

// --- INTERNAMENTO: doentes à espera de cama ocupam macas da sala ---
function aguardamCama(sala) {
    return state.internamento.aguardam[sala] || 0;
}
function totalAguardamCama() {
    return INTERNAMENTO.salas.reduce((t, s) => t + aguardamCama(s), 0);
}

// Vagas de internamento libertadas por passo de 15 min (hora do dia, obra UICD, decisões do gabinete)
function vagasInternamentoPorPasso() {
    const obras = Object.keys(OBRAS).reduce((t, id) => t + (state.upgrades[id] ? OBRAS[id].vagas || 0 : 0), 0);
    return ((INTERNAMENTO.vagasPorHora[horaDoDia()] + obras) / 4) * modificador('internamento') * fatorCalendario('internamento');
}

// Transfere para o internamento quem espera cama, por prioridade (Laranja primeiro). Devolve quantos saíram.
function processarInternamento() {
    const taxa = vagasInternamentoPorPasso();
    let vagas = Math.floor(taxa);
    if (aleatorio() < taxa - vagas) vagas++;
    let saidos = 0;
    for (const sala of INTERNAMENTO.salas) {
        while (vagas > 0 && aguardamCama(sala) > 0) {
            state.internamento.aguardam[sala]--;
            state.rooms[sala].current--;
            state.turno.espera.cama.saidas++;
            state.turno.espera[sala].saidas++;
            vagas--;
            saidos++;
        }
    }
    if (saidos > 0) {
        avisarDesfechoTurno(
            'cama-transferida',
            `🛏️ Vaga de internamento libertada: ${saidos} doente(s) transferido(s), maca(s) libertada(s).`,
        );
    }
    return saidos;
}

function processarEntradaDoentes() {
    // Afluência conforme a hora do dia: média × multiplicador, com variação de ±50%
    // fatorReputacaoAfluencia(): a reputação atrai ou afasta doentes (js/liga.js)
    const media =
        AFLUENCIA.mediaPorPasso *
        AFLUENCIA.porHora[horaDoDia()] *
        modificador('afluencia') *
        fatorCalendario('afluencia') *
        fatorRede() *
        fatorReputacaoAfluencia();
    const novos = Math.round(media * (0.5 + aleatorio()));
    state.flow.admissao += novos;
    state.turno.chegadas = (state.turno.chegadas || 0) + novos;

    // Triagem: capacidade depende do rendimento dos enfermeiros de triagem (+ chefe de enfermagem)
    const triados = Math.min(state.flow.admissao, capacidadeTriagem());
    state.flow.admissao -= triados;
    state.flow.triagem += triados;

    // Encaminhamento por prioridade Manchester; se a sala-alvo estiver cheia, tenta
    // uma sala de menor prioridade. Quem não arranja vaga fica em espera na triagem.
    const ordem = SALAS;
    const emEspera = state.flow.triagem;
    const limites = limitesTriagem(); // js/calendario.js
    for (let i = 0; i < emEspera; i++) {
        const rand = aleatorio();
        const alvo = ordem[limites.findIndex((l) => rand < l)] || 'verde';
        let colocado = false;
        for (let k = ordem.indexOf(alvo); k < ordem.length; k++) {
            const sala = ordem[k];
            if (state.rooms[sala].current < state.rooms[sala].max) {
                state.rooms[sala].current++;
                if (state.turno.entradas) state.turno.entradas[sala]++;
                solicitarMCDT(sala);
                colocado = true;
                break;
            }
        }
        if (colocado) {
            state.flow.triagem--;
            state.turno.espera.triagem.saidas++;
        }
    }
}

function processarAtendimento() {
    const mcdt = fatorMCDT();
    const overtime = state.shiftMinutes >= state.shiftDuration;
    const semStock = state.upgrades.pharmaStock <= 0;
    SALAS.forEach((sala) => {
        const room = state.rooms[sala];
        const emTratamento = room.current - aguardamCama(sala) - aguardamMCDT(sala); // quem aguarda diagnóstico ainda não inicia tratamento
        if (emTratamento <= 0) return;

        let ritmo = ritmoAtendimento(sala);
        const imagensDisponiveis = state.mcdt.resultados[sala]?.imagem || 0;
        ritmo += Math.min(imagensDisponiveis, emTratamento) * MCDT.bonusRitmoImagem;
        ritmo *= 0.7 + 0.3 * mcdt; // MCDT acelera o desfecho clínico
        if (semStock) ritmo *= FARMACIA.ritmoSemStock; // sem medicamentos tudo demora mais

        // Em prorrogação, garantir escoamento dos críticos/muito urgentes (reforços/transferências)
        if (overtime && (sala === 'reanima' || sala === 'laranja')) ritmo = Math.max(ritmo, 0.7);

        if (ritmo <= 0) {
            // Sem profissionais: apenas casos verdes se auto-resolvem lentamente
            if (sala === 'verde' && aleatorio() < 0.35) {
                room.current--;
                state.turno.espera.verde.saidas++;
                registarAlta('verde');
            }
            return;
        }

        let n = Math.floor(ritmo);
        if (aleatorio() < ritmo - n) n++;
        n = Math.min(n, emTratamento);
        const pErro = probabilidadeErro(sala);

        for (let i = 0; i < n; i++) {
            room.current--;
            state.turno.espera[sala].saidas++;
            consumirFarmacia(sala);
            const resultadoDisponivel = consumirResultadoMCDT(sala);
            const reducaoErro =
                resultadoDisponivel === 'laboratorio'
                    ? MCDT.reducaoErroLaboratorio
                    : resultadoDisponivel === 'imagem'
                      ? MCDT.reducaoErroImagem
                      : 1;
            const riscoErro = pErro * reducaoErro;
            if (aleatorio() < riscoErro) registarEventoAdverso(sala);
            const pInt = sala === 'reanima' ? 0.45 : sala === 'laranja' ? 0.22 : sala === 'amarelo' ? 0.08 : 0.01;
            if (aleatorio() < pInt) {
                if (sala === 'reanima') {
                    avisarDesfechoTurno('internamento-reanima', '🏥 Reanimação: decisão de internamento, transferência para a UCI.');
                } else if (INTERNAMENTO.salas.includes(sala)) {
                    avisarDesfechoTurno(
                        `internamento-${sala}`,
                        `🛏️ ${NOME_SALA[sala]}: decisão de internamento; aguarda vaga e ocupa uma maca até à transferência.`,
                        'warn',
                    );
                }
                state.flow.internados++;
                state.turno.internados++;
                contarDesfecho(sala, 'internados');
                // Fica na maca à espera de cama (exceto Reanimação, que segue para a UCI)
                if (INTERNAMENTO.salas.includes(sala)) {
                    room.current++;
                    state.turno.espera[sala].saidas--;
                    state.internamento.aguardam[sala]++;
                }
            } else registarAlta(sala);
        }
        if (sala === 'reanima') state.reputation = Math.min(100, state.reputation + 0.15 * n);
    });

    // Risco clínico: reanimação com doentes mas sem médico atribuído
    if (pessoalDoSector('reanima').length === 0 && state.rooms.reanima.current > 0 && aleatorio() < 0.25) {
        state.turno.criticosPerdidos++;
        contarDesfecho('reanima', 'mortes');
        state.turno.reanimaPerdidos = (state.turno.reanimaPerdidos || 0) + 1;
        state.reputation = Math.max(0, state.reputation - 1.5);
        state.rooms.reanima.current--;
        state.turno.espera.reanima.saidas++;
        logConsole('❌ Doente crítico sem médico na Reanimação — desfecho fatal.', 'alert');
    }
}

// Mortes por espera: quando a espera prevista numa sala (ou na triagem) passa a meta, cada doente
// corre um risco que cresce com o excesso. Só se sorteia com excesso, para não mexer na sequência aleatória.
function excessoEspera(espera, meta) {
    return Math.min(RISCO_CLINICO.excessoMax, Math.max(0, espera / meta - 1));
}
function processarRiscoClinico() {
    const base = RISCO_CLINICO.basePorPasso;
    SALAS.forEach((sala) => {
        const room = state.rooms[sala];
        const emTratamento = room.current - aguardamCama(sala) - aguardamMCDT(sala);
        if (emTratamento <= 0) return;
        if (sala === 'reanima' && pessoalDoSector('reanima').length === 0) return; // regra própria
        const espera = (emTratamento / Math.max(ritmoAtendimento(sala), RISCO_CLINICO.ritmoMinimo)) * 15;
        const excesso = excessoEspera(espera, TEMPO_META[sala]);
        if (excesso <= 0) return;
        const p = base[sala] * excesso * fatorObras('risco', sala);
        let mortes = 0;
        for (let i = 0; i < emTratamento; i++) if (aleatorio() < p) mortes++;
        if (mortes === 0) return;
        room.current -= mortes;
        state.turno.espera[sala].saidas += mortes;
        registarMortes(mortes, `em ${NOME_SALA[sala]} (espera prevista ${Math.round(espera)} min)`);
        contarDesfecho(sala, 'mortes', mortes);
    });

    // Triagem: só quem ainda não foi triado (quem já foi triado espera sala e conta na sala-alvo quando entra)
    const fila = state.flow.admissao;
    if (fila <= 0) return;
    const espera = (fila / Math.max(capacidadeTriagem(), RISCO_CLINICO.ritmoMinimo)) * 15;
    const excesso = excessoEspera(espera, TEMPO_META.triagem);
    if (excesso <= 0) return;
    let mortes = 0;
    for (let i = 0; i < fila; i++) if (aleatorio() < base.triagem * excesso) mortes++;
    if (mortes === 0) return;
    state.flow.admissao -= mortes;
    state.turno.espera.triagem.saidas += mortes;
    registarMortes(mortes, `à espera de triagem (espera prevista ${Math.round(espera)} min)`);
    contarDesfecho('triagem', 'mortes', mortes);
}
function registarMortes(n, onde) {
    state.turno.criticosPerdidos += n;
    if (onde.includes('Reanimação')) state.turno.reanimaPerdidos = (state.turno.reanimaPerdidos || 0) + n;
    state.reputation = Math.max(0, state.reputation - RISCO_CLINICO.reputacao * n);
    logConsole(`❌ ${n === 1 ? 'Um doente morreu' : `${n} doentes morreram`} ${onde}.`, 'alert');
}

function avisarDesfechoTurno(chave, mensagem, tipo = 'success') {
    if (!state.turno.desfechosAvisados) state.turno.desfechosAvisados = {};
    if (state.turno.desfechosAvisados[chave]) return;
    state.turno.desfechosAvisados[chave] = true;
    logConsole(mensagem, tipo);
}

function registarAlta(sala) {
    avisarDesfechoTurno(
        `alta-${sala}`,
        `🏥 Alta em ${NOME_SALA[sala]}: tratamento concluído, doente estabilizado e sem indicação de internamento.`,
    );
    state.flow.altas++;
    state.turno.altas++;
    contarDesfecho(sala, 'altas');
    state.reputation = Math.min(100, state.reputation + 0.04);
}

const NOME_SALA = { reanima: 'Reanimação', laranja: 'Laranjas', amarelo: 'Amarelos', verde: 'Verdes' };

// Erro clínico: custa reputação e dinheiro no fecho do turno
function registarEventoAdverso(sala) {
    state.turno.eventosAdversos++;
    contarDesfecho(sala, 'erros');
    state.reputation = Math.max(0, state.reputation - ERROS.reputacao);
    logConsole(`⚠️ Evento adverso em ${NOME_SALA[sala]}: erro clínico (equipa cansada ou inexperiente erra mais).`, 'warn');
}

// Cada doente tratado gasta medicamentos; avisa quando o stock fica baixo e quando esgota
function consumirFarmacia(sala) {
    const antes = state.upgrades.pharmaStock;
    if (antes <= 0) return;
    const depois = Math.max(0, antes - FARMACIA.consumoPorDoente[sala]);
    state.upgrades.pharmaStock = Math.round(depois * 100) / 100;
    if (antes >= FARMACIA.avisoStock && depois < FARMACIA.avisoStock) {
        logConsole(`💊 Farmácia com stock abaixo de ${FARMACIA.avisoStock}%. Reabastece antes que esgote.`, 'warn');
        mostrarToast('💊 Stock da farmácia baixo!');
    }
    if (depois <= 0) {
        logConsole('❌ Farmácia esgotada! As salas tratam mais devagar e com mais erros.', 'alert');
        mostrarToast('❌ Farmácia esgotada!');
    }
}

// Quem está alocado cansa-se conforme a escala; quem não está alocado descansa
function processarFadiga(contarHoras = true) {
    // Só ganha fadiga quem está no sector nesta hora da escala; conta as horas para o salário
    state.staff.forEach((s) => {
        const presente = deServico(s);
        if (presente && contarHoras) s.horasTrabalhadas = (s.horasTrabalhadas || 0) + 0.25;
        let delta = -FADIGA.recuperacaoSemSector;
        if (presente && s.assignedSector) {
            // Perks de fadiga reduzem em percentagem a fadiga ganha em serviço (nunca abaixo de 0)
            const reducao = Math.min(1, bonusPerkDe(s, 'fadiga', s.assignedSector));
            delta =
                (FADIGA.porPasso[estrategiaDe(s)] || FADIGA.porPasso.padrao) *
                (1 - reducao) *
                (1 - reducaoMarca(s.assignedSector, 'fadiga')) *
                modificador('fadiga') *
                fatorResistencia(s);
        }
        s.fatigue = Math.round(Math.min(100, Math.max(0, s.fatigue + delta)) * 10) / 10;
    });
}

// Intervalo entre turnos: o descanso conta-se hora a hora (processarFadiga, FADIGA.recuperacaoSemSector);
// só quem está de baixa recupera tudo.
function descansoEntreTurnos() {
    state.staff.forEach((s) => {
        if (s.escala === 'baixa') s.fatigue = 0;
    });
}

// --- MERCADO DE CONTRATAÇÃO RENOVÁVEL ---
function escolher(lista) {
    return lista[Math.floor(aleatorio() * lista.length)];
}
function escolherPonderado(pesos) {
    const total = Object.values(pesos).reduce((a, b) => a + b, 0);
    let r = aleatorio() * total;
    for (const [k, w] of Object.entries(pesos)) {
        r -= w;
        if (r < 0) return k;
    }
    return Object.keys(pesos)[0];
}
function gerarCandidato() {
    const g = GERADOR_CANDIDATOS;
    const role = escolherPonderado(g.pesoPapel);
    const papel = g.papeis[role];
    const feminino = aleatorio() < 0.5;
    const nome = `${escolher(feminino ? g.nomesF : g.nomesM)} ${escolher(g.apelidos)}`;
    const exp = Math.round(papel.exp[0] + aleatorio() * (papel.exp[1] - papel.exp[0]));
    const t = (exp - papel.exp[0]) / (papel.exp[1] - papel.exp[0]);
    const salary = Math.round((papel.salario[0] + t * (papel.salario[1] - papel.salario[0])) / 5) * 5;
    return garantirAtributos({
        id: state.pessoaSeq++,
        name: `${feminino ? papel.prefixoF : papel.prefixoM} ${nome}`,
        role,
        spec: escolher(papel.specs),
        exp,
        salary,
        avatarIdx: Math.floor(aleatorio() * NUM_AVATARES),
        perks: sortearPerks(role),
    });
}
// Até MERCADO.maxPerks perks diferentes, só dos que servem a este papel
function sortearPerks(role) {
    const possiveis = Object.keys(PERKS).filter((id) => PERKS[id].papeis.includes(role));
    const n = Math.floor(aleatorio() * (MERCADO.maxPerks + 1));
    const escolhidos = [];
    while (escolhidos.length < n && possiveis.length) {
        escolhidos.push(possiveis.splice(Math.floor(aleatorio() * possiveis.length), 1)[0]);
    }
    return escolhidos;
}
// No fim de cada turno: alguns candidatos desistem e chegam novos. Devolve quantos entraram.
// Candidatos disputados por outras ULS saem mais depressa (o mesmo número de sorteios, a sequência não muda)
function renovarMercado() {
    state.market = state.market.filter(
        (c) => aleatorio() >= MERCADO.probSaida * (1 + rivaisInteressados(c).length * NEGOCIACAO.saidaPorRival),
    );
    let novos = 0;
    while (novos < MERCADO.novosPorTurno && state.market.length < MERCADO.tamanhoMaximo) {
        state.market.push(gerarCandidato());
        novos++;
    }
    return novos;
}

// Eventos definidos em data/eventos.js; no máximo um por passo
function eventosAleatorios() {
    for (const ev of EVENTOS) {
        if (aleatorio() < ev.probabilidade) {
            logConsole(ev.texto, ev.tipo);
            ev.aplicar(state);
            if (ev.externo) state.turno.externos++;
            return;
        }
    }
}

// Fecho do turno: contas do SNS e Liga. Devolve o relatório (a interface trata das mensagens).
function fecharTurno() {
    const horaInicio = horaInicioTurno();
    state.shiftRunning = false;
    state.shiftMinutes = 0;
    state.turnCount++;
    const progressao = atualizarProgressaoTurno();

    const rep = state.reputation;

    // --- RECEITA (financiamento do SNS) ---
    // modificador('receita'): programas e cortes decididos no gabinete
    const fReceita = modificador('receita');
    const receitaBase = Math.round(ECONOMIA.financiamentoBase * fReceita);
    const receitaAltas = Math.round(state.turno.altas * ECONOMIA.receitaPorAlta * fReceita);
    const receitaInt = Math.round(state.turno.internados * ECONOMIA.receitaPorInternamento * fReceita);
    const bonusRep = rep >= 70 ? Math.round((rep - 70) * ECONOMIA.bonusReputacao) : 0;
    const receitaTotal = receitaBase + receitaAltas + receitaInt + bonusRep;

    // --- CUSTOS ---
    // As horas de serviço fazem evoluir os atributos (js/profissionais.js), antes de a escala as pôr a zero
    const evolucoes = evoluirProfissionais();
    // Salários de quem esteve de serviço (horas extra e tarefeiros incluídos); baixas novas
    const escala = fecharEscalaDoTurno();
    // Moral da equipa (js/moral.js): pedidos ao diretor e demissões; contratos a termo (js/mercado.js)
    const moral = processarMoral({ mortes: state.turno.criticosPerdidos, reputacao: rep });
    const contratos = processarContratos();
    // Internato (js/internos.js): quem acaba passa a especialista; concurso novo quando chega a altura
    const internato = concluirInternatos();
    internato.novos = processarInternato();
    const totalSalarios = escala.salarios;
    const custoFuncionamento = ECONOMIA.custoEstrutura + (state.turno.altas + state.turno.internados) * ECONOMIA.custoPorDoente;
    const penalRep = rep < 70 ? Math.round((70 - rep) * ECONOMIA.penalizacaoReputacao) : 0;
    const multas = state.turno.criticosPerdidos * ECONOMIA.multaCriticoPerdido;
    const custoEventos = state.turno.eventosAdversos * ERROS.custo;
    const custoEsperaCama = Math.round((state.turno.espera.cama.minutos / 60) * ECONOMIA.custoHoraCama);
    // Marcas de equipamento (js/regras.js): manutenção, reparações e avarias para o turno seguinte
    const equipamento = processarEquipamento();
    const custosTotal = totalSalarios + custoFuncionamento + penalRep + multas + custoEventos + custoEsperaCama + equipamento.custo;

    const saldoTurno = receitaTotal - custosTotal;
    state.budget += saldoTurno;
    state.turno.receita = receitaTotal;
    state.turno.custos = custosTotal;

    const tempos = temposMedios();

    // --- ENTRE TURNOS: descanso da equipa e mercado novo ---
    const fadigaFimTurno = state.staff.length ? Math.round(state.staff.reduce((t, p) => t + p.fatigue, 0) / state.staff.length) : 0;
    descansoEntreTurnos();
    const novosCandidatos = renovarMercado();
    if (novosCandidatos > 0) logConsole(`📋 Mercado: ${novosCandidatos} candidato(s) novo(s) disponível(is).`, 'success');

    // --- GABINETE: efeitos temporários avançam, prazos esgotam e chegam assuntos novos ---
    const gabinete = processarGabinete({ fadigaMedia: fadigaFimTurno, tempos });

    // --- LIGA SNS (js/liga.js): pontos do turno, rivais e fecho do mês ---
    // Depois do gabinete, para o prémio/castigo do mês durar os turnos todos do mês seguinte
    const liga = processarLiga({ rep, criticosPerdidos: state.turno.criticosPerdidos, tempoLaranja: tempos.laranja });
    // --- TUTELA (js/tutela.js): objetivos da época, prémio, confiança e despedimento ---
    const tutela = processarTutela({
        saldo: saldoTurno,
        mortes: state.turno.criticosPerdidos,
        tempoLaranja: tempos.laranja,
        fimDeMes: liga.fimDeMes,
    });
    // --- CARREIRA DO DIRETOR (js/carreira.js): prémios, prestígio e propostas no fim da época ---
    const carreira = processarCarreira(tutela);
    // --- IMPRENSA (js/imprensa.js): notícia do turno e conferência de imprensa ---
    const imprensa = processarImprensa({
        mortes: state.turno.criticosPerdidos,
        tempos,
        eficaz: liga.eficaz,
        liga,
        saidas: [...moral.saidas, ...contratos.saidas],
    });

    // --- HISTÓRIAS (js/historias.js): o caso que ficou sem decisão resolve-se sozinho ---
    const historias = fecharHistoriasDoTurno();

    const obra = avancarObra(); // js/obras.js
    const rede = processarRede(); // js/rede.js

    const relatorio = {
        horaInicio,
        obra,
        rede,
        historias,
        tempos,
        liga,
        tutela,
        imprensa,
        carreira,
        fadigaFimTurno,
        eventosAdversos: state.turno.eventosAdversos,
        custoEventos,
        novosCandidatos,
        evolucoes,
        moral,
        contratos,
        internato,
        progressao,
        assuntosNovos: gabinete.novos,
        assuntosExpirados: gabinete.expirados,
        receitaBase,
        receitaAltas,
        receitaInt,
        bonusRep,
        receitaTotal,
        totalSalarios,
        penalRep,
        multas,
        custoFuncionamento,
        custoEsperaCama,
        equipamento,
        horasExtra: escala.horasExtra,
        custoTarefeiros: escala.tarefeiros,
        baixasNovas: escala.baixasNovas,
        deServico: escala.deServico,
        custosTotal,
        saldoTurno,
        aguardamCama: totalAguardamCama(),
    };
    relatorio.analise = analisarTurno(relatorio);
    relatorio.indicadores = registarIndicadores(relatorio, liga);
    relatorio.desafios = processarDesafios(relatorio);
    relatorio.cenario = avancarCenario(relatorio);
    return relatorio;
}
