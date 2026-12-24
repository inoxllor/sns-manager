// --- GRAVAR / CARREGAR JOGO E PREFERÊNCIAS (localStorage) ---

// Valores por omissão para campos que não existiam em jogos gravados antigos.
// Cada campo novo do state precisa de uma linha aqui. Testado em tests/persistencia.test.js.
function aplicarCompatibilidade(s) {
    if (!Array.isArray(s.equipment)) s.equipment = [];
    s.equipment.forEach((e) => {
        if (!MARCAS_EQUIP[e.marca]) e.marca = 'padrao'; // antes de haver marcas (data/equipamentos.js)
        if (typeof e.avariado !== 'boolean') e.avariado = false;
    });
    if (Array.isArray(s.staff)) {
        s.staff.forEach((p) => {
            if (!Array.isArray(p.perks)) p.perks = [];
            garantirAtributos(p); // atributos de 1 a 20 (js/profissionais.js)
            garantirMoral(p); // moral e pedidos (js/moral.js)
            if (p.contratoAte === undefined) p.contratoAte = null; // sem termo (js/mercado.js)
        });
    }
    if (Array.isArray(s.market)) {
        s.market.forEach((p) => {
            if (!Array.isArray(p.perks)) p.perks = [];
            garantirAtributos(p);
        });
    }
    if (typeof s.equipSeq !== 'number') s.equipSeq = 1000;
    if (!s.turno) s.turno = turnoVazio();
    if (!s.turno.espera) s.turno.espera = turnoVazio().espera;
    if (typeof s.turno.eventosAdversos !== 'number') s.turno.eventosAdversos = 0;
    if (typeof s.turno.reanimaPerdidos !== 'number') s.turno.reanimaPerdidos = 0;
    if (!s.turno.desfechosAvisados || typeof s.turno.desfechosAvisados !== 'object') s.turno.desfechosAvisados = {};
    if (!s.turno.medidas?.sectores || !s.turno.medidas.exames) s.turno.medidas = medidasVazias();
    if (!s.turno.alertasVistos || typeof s.turno.alertasVistos !== 'object') s.turno.alertasVistos = {};
    if (!s.progressao || typeof s.progressao !== 'object') s.progressao = { turnosSeguros: 0, desbloqueados: [] };
    if (typeof s.progressao.turnosSeguros !== 'number') s.progressao.turnosSeguros = 0;
    if (!Array.isArray(s.progressao.desbloqueados)) s.progressao.desbloqueados = [];
    if (typeof s.turno.pausaInteligenteDisparada !== 'boolean') s.turno.pausaInteligenteDisparada = false;
    if (!s.turno.entradas) s.turno.entradas = turnoVazio().entradas;
    if (!s.turno.espera.cama) s.turno.espera.cama = { minutos: 0, saidas: 0 };
    if (!s.internamento) s.internamento = { aguardam: { laranja: 0, amarelo: 0, verde: 0 } };
    if (s.upgrades && typeof s.upgrades.uicd !== 'boolean') s.upgrades.uicd = false;
    if (!s.mcdt || typeof s.mcdt !== 'object')
        s.mcdt = {
            proximoId: 1,
            avaliados: 0,
            fila: [],
            emCurso: [],
            aguardam: { reanima: 0, laranja: 0, amarelo: 0, verde: 0 },
            resultados: Object.fromEntries(['reanima', 'laranja', 'amarelo', 'verde'].map((sala) => [sala, { laboratorio: 0, imagem: 0 }])),
            concluidos: 0,
        };
    if (!Array.isArray(s.mcdt.fila)) s.mcdt.fila = [];
    if (!Array.isArray(s.mcdt.emCurso)) s.mcdt.emCurso = [];
    [...s.mcdt.fila, ...s.mcdt.emCurso].forEach((pedido) => {
        if (typeof pedido.passosEspera !== 'number') pedido.passosEspera = 0;
        if (typeof pedido.alertaAtraso !== 'boolean') pedido.alertaAtraso = false;
    });
    if (typeof s.mcdt.proximoId !== 'number') s.mcdt.proximoId = 1;
    if (typeof s.mcdt.avaliados !== 'number') s.mcdt.avaliados = 0;
    if (typeof s.mcdt.concluidos !== 'number') s.mcdt.concluidos = 0;
    ['reanima', 'laranja', 'amarelo', 'verde'].forEach((sala) => {
        if (!s.mcdt.aguardam || typeof s.mcdt.aguardam[sala] !== 'number') s.mcdt.aguardam = { ...(s.mcdt.aguardam || {}), [sala]: 0 };
        const resultadoAntigo = s.mcdt.resultados && s.mcdt.resultados[sala];
        // Saves antigos guardavam apenas uma contagem; preserva-se como resultado laboratorial.
        if (typeof resultadoAntigo === 'number') {
            s.mcdt.resultados[sala] = { laboratorio: resultadoAntigo, imagem: 0 };
        } else {
            s.mcdt.resultados[sala] = {
                laboratorio: typeof resultadoAntigo?.laboratorio === 'number' ? resultadoAntigo.laboratorio : 0,
                imagem: typeof resultadoAntigo?.imagem === 'number' ? resultadoAntigo.imagem : 0,
            };
        }
    });
    if (typeof s.autoAbrirFluxo !== 'boolean') s.autoAbrirFluxo = false;
    if (!s.gabinete) s.gabinete = { caixa: [], historico: [], seq: 1 };
    if (!Array.isArray(s.modificadores)) s.modificadores = [];
    if (typeof s.escalaAuto !== 'boolean') s.escalaAuto = false;
    if (typeof s.tarefeirosAuto !== 'boolean') s.tarefeirosAuto = true;
    if (!Array.isArray(s.presetsEscala)) s.presetsEscala = [];
    if (s.cenario === undefined) s.cenario = null;
    if (!s.tutela) s.tutela = tutelaVazia();
    s.desafios = { ...desafiosVazio(), ...(s.desafios && typeof s.desafios === 'object' ? s.desafios : {}) };
    if (typeof s.turno.externos !== 'number') s.turno.externos = 0;
    if (!s.internato) s.internato = internatoVazio();
    if (!s.imprensa) s.imprensa = imprensaVazia();
    if (typeof s.calendario?.mesInicial !== 'number') s.calendario = calendarioVazio();
    if (!s.obras || !Array.isArray(s.obras.feitas)) s.obras = obrasVazio();
    s.historias = { ...historiasVazio(s.turnCount || 1), ...(s.historias && typeof s.historias === 'object' ? s.historias : {}) };
    if (!Array.isArray(s.rede?.vizinhos)) s.rede = criarRede(s.hospitalId);
    if (!s.carreira) s.carreira = carreiraVazia(s);
    if (!Array.isArray(s.historico)) s.historico = [];
    if (!s.liga) {
        // Jogos antigos: a tabela que já existe continua, e o mês fecha quando completar os turnos
        const jogador = (s.league || []).find((h) => h.isPlayer);
        s.liga = { mes: 1, turnoNoMes: jogador ? jogador.turns % LIGA.turnosPorMes : 0, resultados: [] };
    }
    if (typeof s.hospitalId !== 'string') {
        // Jogos antigos só guardavam o nome: procura-o na lista, senão fica o que era o inicial
        const h = HOSPITAIS_SNS.find((x) => x.nome === s.hospitalName);
        s.hospitalId = h ? h.id : HOSPITAL_JOGOS_ANTIGOS;
    }
    if (Array.isArray(s.league)) {
        // Rivais antigos sem perfil: a reputação que tinham passa a ser a típica
        s.league.forEach((h) => {
            if (!h.isPlayer && !h.perfil) h.perfil = { rep: h.rep, variacao: 5, eficacia: 0.6 };
        });
    }
    if (Array.isArray(s.staff)) {
        s.staff.forEach((p) => {
            // Escalas semanais: a folga passou a vir da escala (p.semana); só a baixa fica em p.escala.
            // Quem não tem semana entra na escala com garantirEscala() (js/escalas.js) ao carregar.
            if (!p.escala || p.escala === 'folga') p.escala = 'servico';
            if (!Array.isArray(p.horasRecentes)) p.horasRecentes = [];
            delete p.servicoRecente;
            if (p.tarefeiro && !Array.isArray(p.horas)) {
                // Tarefeiro antigo: faz o turno inteiro
                const t = s.turnCount || 0;
                const ini = (Math.floor(t / 2) % 7) * 24 + (t % 2 === 0 ? 8 : 20);
                p.horas = Array.from({ length: 12 }, (_, k) => (ini + k) % 168);
            }
        });
    }
    if (s.theme === 'theme-comando' || typeof s.theme !== 'string') s.theme = 'theme-noite';
    if (typeof s.pessoaSeq !== 'number') {
        const ids = [...(s.staff || []), ...(s.market || [])].map((p) => p.id);
        s.pessoaSeq = Math.max(200, ...ids.map((id) => id + 1));
    }
    return s;
}

// Identificadores de temporizadores não sobrevivem a um reload do browser.
// Mantém a indicação de turno em curso para que o temporizador seja recriado; um turno gravado em
// pausa volta em pausa, para o jogador não encontrar a urgência a correr sozinha.
function prepararRetomaTurno(s) {
    const retomar = s.shiftRunning === true;
    s.timerId = null;
    s.pausado = retomar && s.pausado === true;
    return retomar;
}

// --- TRÊS ESPAÇOS DE GRAVAÇÃO ---
// O espaço 1 usa a chave de sempre: quem já tinha um jogo gravado encontra-o lá.
const ESPACOS_GRAVACAO = [1, 2, 3];
let espacoAtivo = 1; // onde grava o jogo aberto, incluindo a gravação automática; null no desafio do dia, que não se grava

function chaveEspaco(n) {
    return n === 1 ? 'sns_manager_save' : `sns_manager_save_${n}`;
}

// O jogo gravado no espaço, null se está vazio, ou { danificado: true } se não se consegue ler
function lerEspaco(n) {
    try {
        const texto = localStorage.getItem(chaveEspaco(n));
        if (!texto) return null;
        const jogo = JSON.parse(texto);
        return Array.isArray(jogo?.staff) ? jogo : { danificado: true };
    } catch (e) {
        return { danificado: true };
    }
}

// Número do espaço com a última gravação legível, ou null
function espacoMaisRecente() {
    let melhor = null;
    for (const n of ESPACOS_GRAVACAO) {
        const jogo = lerEspaco(n);
        if (!jogo || jogo.danificado) continue;
        // As gravações de antes dos três espaços não têm data
        if (!melhor || (jogo.gravadoEm || 0) > melhor.quando) melhor = { n, quando: jogo.gravadoEm || 0 };
    }
    return melhor && melhor.n;
}

function apagarEspaco(n) {
    try {
        localStorage.removeItem(chaveEspaco(n));
    } catch (e) {}
}

// automatico = true: gravação no fim de cada turno, sem toast (o relatório do turno já tem um)
function salvarJogo(automatico = false) {
    if (!espacoAtivo) {
        if (!automatico) mostrarToast('O desafio do dia não se grava: joga-se de uma vez.');
        return false;
    }
    try {
        localStorage.setItem(chaveEspaco(espacoAtivo), JSON.stringify({ ...state, timerId: null, gravadoEm: Date.now() }));
    } catch (e) {
        mostrarToast('⚠️ Não foi possível gravar o jogo neste browser.');
        return false;
    }
    if (!automatico) mostrarToast(`💾 Jogo guardado no espaço ${espacoAtivo}.`);
    return true;
}

// Sem espaço indicado, abre a última gravação
function carregarJogoSalvo(espaco = espacoMaisRecente() ?? espacoAtivo) {
    const saved = localStorage.getItem(chaveEspaco(espaco));
    if (saved) {
        let gravado;
        try {
            // Os valores por omissão entram antes de juntar ao state: um campo que falte na gravação
            // não pode herdar o valor do jogo que está aberto.
            gravado = aplicarCompatibilidade(JSON.parse(saved));
            delete gravado.gravadoEm; // é da gravação, não do jogo
        } catch (e) {
            mostrarToast('⚠️ A gravação está danificada e não pôde ser carregada.');
            return;
        }
        if (state.timerId) clearInterval(state.timerId); // evita dois temporizadores ao carregar durante um turno
        Object.assign(state, gravado);
        definirSemente(null); // a semente de um cenário ou desafio aberto antes não passa para este jogo
        espacoAtivo = espaco;
        garantirEscala(); // jogos de antes das escalas semanais
        prepararRetomaTurno(state);
        state.pausaInicio = performance.now();
        motivoPausa = state.pausado ? 'manual' : null;
        setAutoFluxo(state.autoAbrirFluxo); // sincroniza preferência persistente
        aplicarPreferenciaAutoFluxo(); // atualiza a checkbox no ecrã
        recalcularCapacidades();
        mudarTema(state.theme || 'theme-noite');
        document.getElementById('main-menu-overlay').style.display = 'none';
        esquecerIndicadores();
        atualizarUI();
        // Redesenha o separador aberto; com um turno em curso, as áreas de gestão dão lugar à urgência
        const aberto = document.querySelector('.tab-content.active')?.id.replace('tab-', '') || 'simulacao';
        switchTab(tabBloqueadaDuranteTurno(aberto) ? 'simulacao' : aberto);
        reiniciarMapa();
        arrancarTemporizador();
        mostrarToast(`📂 Jogo do espaço ${espaco} carregado.`);
    } else {
        mostrarToast('⚠️ Nenhum jogo salvo encontrado!');
    }
}

function resetarDados() {
    if (confirm('Isto apaga os três espaços de gravação. Queres mesmo recomeçar?')) {
        ESPACOS_GRAVACAO.forEach(apagarEspaco);
        location.reload();
    }
}

// Preferência de auto-abertura do Fluxo Tático (persistente entre sessões)
function setAutoFluxo(v) {
    state.autoAbrirFluxo = !!v;
    try {
        localStorage.setItem('sns_auto_fluxo', v ? '1' : '0');
    } catch (e) {}
}

function aplicarPreferenciaAutoFluxo() {
    try {
        const pref = localStorage.getItem('sns_auto_fluxo');
        if (pref !== null) state.autoAbrirFluxo = pref === '1';
    } catch (e) {}
    const chk = document.getElementById('chk-auto-fluxo');
    if (chk) chk.checked = !!state.autoAbrirFluxo;
}

// --- RECORDES DOS CENÁRIOS (no browser, fora do jogo gravado) ---
function lerRecordes() {
    try {
        return JSON.parse(localStorage.getItem('sns_recordes')) || {};
    } catch (e) {
        return {};
    }
}

// Junta uma entrada { pontos, diretor, hospital, data } aos recordes do cenário. Devolve a posição
// (1 = melhor) ou null se não entrou nos CENARIO_PONTOS.recordesPorCenario melhores.
function registarRecorde(cenarioId, entrada) {
    const todos = lerRecordes();
    const lista = [...(todos[cenarioId] || []), entrada].sort((a, b) => b.pontos - a.pontos);
    const posicao = lista.indexOf(entrada) + 1;
    todos[cenarioId] = lista.slice(0, CENARIO_PONTOS.recordesPorCenario);
    try {
        localStorage.setItem('sns_recordes', JSON.stringify(todos));
    } catch (e) {}
    return posicao <= CENARIO_PONTOS.recordesPorCenario ? posicao : null;
}

// Snapshot do jogo para relatórios de erros ou para partilhar um desafio: o estado completo
// (sem o temporizador) e o relatório do último turno, se houver. Devolve um objeto (a interface
// transforma-o em ficheiro JSON). lerSnapshot() valida-o para voltar a carregar.
function snapshotJogo(relatorio = null) {
    return {
        formato: 'sns-manager-snapshot',
        versao: 1,
        criadoEm: new Date().toISOString(),
        turno: state.turnCount,
        hospital: state.hospitalName,
        relatorio,
        state: JSON.parse(JSON.stringify({ ...state, timerId: null })),
    };
}

// Lê o texto de um snapshot e devolve o estado pronto a carregar (com os valores por omissão
// de aplicarCompatibilidade). Lança um erro se o ficheiro não for um snapshot do jogo.
function lerSnapshot(texto) {
    const dados = JSON.parse(texto);
    if (dados?.formato !== 'sns-manager-snapshot' || !Array.isArray(dados.state?.staff)) {
        throw new Error('O ficheiro não é um snapshot do SNS Manager.');
    }
    return aplicarCompatibilidade(dados.state);
}
