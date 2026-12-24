// --- INTERFACE: temas, separadores, toasts, consola, painel principal e ranking ---

// Avatares em pixel art: js/avatares.js

// --- GESTÃO DE TEMAS E INTERFACE ---
const TEMAS = [
    'theme-noite',
    'theme-grafite',
    'theme-cyberpunk',
    'theme-emerald',
    'theme-retro',
    'theme-contraste',
    'theme-hospital',
    'theme-mar',
    'theme-papel',
];

const TEMA_INICIAL = 'theme-hospital'; // claro, para quem ainda não escolheu (RG, 2026-12-24)

// Ao abrir a página: o tema escolhido neste browser; antes de haver essa preferência, o do último jogo gravado
function aplicarTemaInicial() {
    let tema = null;
    try {
        tema = localStorage.getItem('sns_tema');
    } catch (e) {}
    if (!tema) {
        const recente = espacoMaisRecente();
        if (recente !== null) tema = lerEspaco(recente).theme || 'theme-noite'; // era o tema de então
    }
    mudarTema(tema || TEMA_INICIAL, false);
}

function mudarTema(tema, lembrar = true) {
    if (tema === 'theme-comando') tema = 'theme-noite';
    if (!TEMAS.includes(tema)) tema = TEMA_INICIAL;
    if (lembrar) {
        try {
            localStorage.setItem('sns_tema', tema);
        } catch (e) {}
    }
    document.body.className = tema;
    // Trocar a classe do tema não pode apagar as preferências de acessibilidade (js/preferencias.js)
    if (typeof aplicarPreferenciasVisuais === 'function') aplicarPreferenciasVisuais();
    state.theme = tema;
    const menu = document.getElementById('select-theme');
    const jogo = document.getElementById('theme-selector-ingame');
    if (menu) menu.value = tema;
    if (jogo) jogo.value = tema;
    const descricoes = {
        'theme-noite': 'Noite: azul fechado, texto claro e acento teal. Leitura longa.',
        'theme-grafite': 'Grafite: cinzento neutro, pouco acento.',
        'theme-hospital': 'Hospital: superfície clara e fria, leitura diurna.',
        'theme-mar': 'Mar: claro branco-azulado, mais aberto do que o Hospital.',
        'theme-papel': 'Papel: claro quente, para luz ambiente.',
        'theme-retro': 'Retro: tipografia pixel, cores saturadas e contornos marcados.',
        'theme-cyberpunk': 'Cyberpunk: preto e néon, contraste alto.',
        'theme-emerald': 'Esmeralda: verdes profundos e acentos dourados.',
        'theme-contraste': 'Alto contraste: preto, branco e contornos fortes para acessibilidade.',
    };
    const descricao = document.getElementById('theme-description');
    if (descricao) descricao.textContent = descricoes[tema] || '';
}

// Secções que vivem dentro de outro separador: abrir uma abre o separador e desloca até ela.
const SECCOES_INTEGRADAS = { tactical: 'simulacao', alocacao: 'simulacao', lideranca: 'gabinete' };

function switchTab(pedido) {
    const tabId = SECCOES_INTEGRADAS[pedido] || pedido;
    if (tabBloqueadaDuranteTurno(tabId)) {
        mostrarToast('⏱️ Esta área de gestão abre entre turnos. Durante o turno, usa o mapa, a alocação e as acções operacionais.');
        return;
    }
    document.querySelectorAll('.tab-btn').forEach((btn) => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));

    const targetContent = document.getElementById(`tab-${tabId}`);
    if (targetContent) targetContent.classList.add('active');

    const activeBtn = Array.from(document.querySelectorAll('.tab-btn')).find((b) => b.getAttribute('onclick').includes(tabId));
    if (activeBtn) activeBtn.classList.add('active');

    if (tabId === 'simulacao') {
        renderizarFormularioAlocacao();
        inicializarMapa();
    }
    if (tabId === 'mercado') {
        renderizarMercado();
        renderizarEquipamentos();
    }
    if (tabId === 'ranking') {
        renderizarRanking();
        renderizarIndicadores();
        renderizarConquistas(); // js/conquistas-ui.js
    }
    if (tabId === 'gabinete') {
        mudarVistaGabinete(pedido === 'lideranca' ? 'lideranca' : 'decisoes');
        renderizarGabinete();
        atualizarSelectsLideranca();
        renderizarEscala();
    }
    if (VISTA_DA_SECCAO[pedido]) mudarVistaUrgencia(VISTA_DA_SECCAO[pedido]);
    if (tabId === 'gabinete' && tabId !== pedido) window.scrollTo({ top: 0 });
    else if (tabId !== pedido) document.getElementById(`tab-${pedido}`)?.scrollIntoView({ block: 'start' });
}

// Vistas do Gabinete: numa só página, a escala ficava por baixo de todos os outros cartões
function mudarVistaGabinete(vista) {
    document.getElementById('tab-gabinete').dataset.vista = vista;
    document.querySelectorAll('.vistas-gabinete button').forEach((b) => {
        const ativa = b.dataset.vista === vista;
        b.classList.toggle('active', ativa);
        b.setAttribute('aria-pressed', String(ativa));
    });
}

function abrirVistaGabinete(vista) {
    mudarVistaGabinete(vista);
    window.scrollTo({ top: 0 });
}

function atualizarDisponibilidadeGestao() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
        const onclick = btn.getAttribute('onclick') || '';
        const tabId = onclick.match(/switchTab\('([^']+)'\)/)?.[1];
        const bloqueado = tabId ? tabBloqueadaDuranteTurno(tabId) : false;
        // Fica clicável: ao tocar, switchTab() explica porque está fechada (num telemóvel não há dica ao passar o rato)
        btn.setAttribute('aria-disabled', String(bloqueado));
        if (bloqueado) btn.title = 'Disponível entre turnos';
        else if (btn.title === 'Disponível entre turnos') btn.removeAttribute('title');
    });
}

// acao (opcional): botão da notificação, no formato das ações dos alertas (js/alertas-ui.js)
const MAX_TOASTS = 3;
function mostrarToast(msg, acao = null) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = msg;
    if (acao) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-mini';
        b.textContent = acao.rotulo;
        b.onclick = () => {
            toast.remove();
            executarAcaoAlerta(acao);
        };
        toast.appendChild(b);
    }
    container.appendChild(toast);
    // Muitas notificações juntas tapavam os botões: ficam só as mais recentes
    while (container.childElementCount > MAX_TOASTS) container.firstElementChild.remove();
    setTimeout(() => toast.remove(), acao ? 8000 : 4000);
}

const MAX_LINHAS_REGISTO = 300; // sem limite, a página ficava mais lenta a cada turno
function logConsole(msg, tipo = '') {
    const box = document.getElementById('console-log');
    const div = document.createElement('div');
    if (tipo) div.className = `log-${tipo}`;
    // Hora do jogo, não a do computador: é a que o jogador vê no relógio do turno
    div.innerHTML = `<span class="log-hora">${horaRelogio()}</span> ${msg}`;
    box.appendChild(div);
    while (box.childElementCount > MAX_LINHAS_REGISTO) box.firstElementChild.remove();
    const ultimo = document.getElementById('registo-ultimo');
    if (ultimo) ultimo.textContent = msg.trim(); // última linha, visível com o registo recolhido
    box.scrollTop = box.scrollHeight;
}

// --- REAÇÃO DOS INDICADORES: mostra quanto mudou o saldo, a reputação e o lugar na Liga ---
let indicadoresVistos = null;

// Ao trocar de jogo não há "ganho" nem "perda" para mostrar (js/main.js e js/persistencia.js)
function esquecerIndicadores() {
    indicadoresVistos = null;
}

function reagirIndicadores() {
    if (janelaAberta()) return; // tapado por uma janela, ninguém via: mostra-se ao fechá-la
    const agora = {
        'b-val': Math.round(state.budget),
        'rep-val': Math.round(state.reputation),
        'ranking-pos-val': -posicaoJogador(), // subir na tabela é um número mais baixo
    };
    if (indicadoresVistos) {
        for (const [id, valor] of Object.entries(agora)) {
            const delta = valor - indicadoresVistos[id];
            if (delta) mostrarVariacao(id, delta);
        }
    }
    indicadoresVistos = agora;
}

function mostrarVariacao(id, delta) {
    const kpi = document.getElementById(id)?.closest('.kpi');
    if (!kpi) return;
    const n = Math.abs(delta).toLocaleString('pt-PT');
    const texto = { 'b-val': `€${n}`, 'rep-val': `${n}%`, 'ranking-pos-val': n }[id];
    const sinal = id === 'ranking-pos-val' ? (delta > 0 ? '▲ ' : '▼ ') : delta > 0 ? '+' : '−';
    kpi.querySelector('.kpi-variacao')?.remove();
    const el = document.createElement('span');
    el.className = `kpi-variacao ${delta > 0 ? 'kpi-sobe' : 'kpi-desce'}`;
    el.setAttribute('aria-hidden', 'true'); // o valor novo já está no indicador
    el.textContent = sinal + texto;
    kpi.appendChild(el);
    setTimeout(() => el.remove(), 2400);
}

// --- ATUALIZAÇÃO DA INTERFACE (UI) ---
function atualizarUI() {
    sincronizarControlosTurno();
    atualizarDisponibilidadeGestao();
    document.getElementById('director-name-display').innerText = state.directorName;
    document.getElementById('hospital-name-display').innerText = state.hospitalName;
    document.getElementById('director-avatar-display').innerHTML = gerarPixelAvatarSVG(state.selectedAvatar);

    document.getElementById('b-val').innerText = `€${state.budget.toLocaleString('pt-PT')}`;
    setTxt('director-overview-budget', `€${state.budget.toLocaleString('pt-PT')}`);
    setTxt('director-overview-reputation', `${Math.round(state.reputation)}%`);
    setTxt('director-overview-ranking', `${posicaoJogador()}º`);
    setTxt(
        'director-overview-patients',
        SALAS.reduce((total, sala) => total + state.rooms[sala].current, 0),
    );
    setTxt('director-overview-beds', totalAguardamCama());
    setTxt('director-overview-pharmacy', `${Math.round(state.upgrades.pharmaStock)}%`);
    document.getElementById('rep-val').innerText = `${Math.round(state.reputation)}%`;
    const nAssuntos =
        state.gabinete.caixa.length + pedidosPendentes().length + (state.imprensa.conferencia ? 1 : 0) + (state.rede.pedido ? 1 : 0);
    const badge = document.getElementById('gabinete-n');
    badge.innerText = nAssuntos;
    badge.classList.toggle('has-alerts', nAssuntos > 0);
    const stockBaixo = state.upgrades.pharmaStock < 40;
    const badgeRecursos = document.getElementById('recursos-alertas-n');
    if (badgeRecursos) {
        badgeRecursos.textContent = stockBaixo ? '1' : '0';
        badgeRecursos.hidden = !stockBaixo;
        badgeRecursos.classList.toggle('has-alerts', stockBaixo);
        badgeRecursos.setAttribute('aria-label', stockBaixo ? 'Alerta: stock farmacêutico baixo' : 'Sem alertas de recursos');
    }
    if (document.getElementById('tab-gabinete').classList.contains('active')) {
        renderizarGabinete();
        renderizarEscala();
    }

    const relogio = horaRelogio();
    document.getElementById('t-val').innerText = relogio;
    const turnoDeDia = horaInicioTurno() === AFLUENCIA.inicioTurnoDia;
    setTxt('turno-tipo', turnoDeDia ? 'dia' : 'noite');
    setTxt('turno-icone', turnoDeDia ? '☀️' : '🌙');
    const progresso = document.getElementById('shift-progress-fill');
    if (progresso) progresso.style.width = `${Math.min(100, (state.shiftMinutes / state.shiftDuration) * 100)}%`;
    setTxt('kpi-altas', state.turno.altas);
    setTxt(
        'progressao-resumo',
        `Progressão: ${state.progressao.turnosSeguros}/${PROGRESSAO.desbloqueios.imprensa} turnos seguros · ${state.progressao.desbloqueados.length}/4 sistemas desbloqueados`,
    );
    // Posição na liga no cabeçalho (antes só mudava ao abrir o separador Liga)
    setTxt('ranking-pos-val', `${posicaoJogador()}º`);
    reagirIndicadores();
    atualizarPrevisao();
    if (document.getElementById('tab-ranking')?.classList.contains('active')) {
        renderizarRanking();
        renderizarIndicadores();
        renderizarConquistas();
    }

    // Atualização do Heatmap
    SALAS.forEach((r) => {
        const cur = state.rooms[r].current;
        const max = state.rooms[r].max;
        const pct = Math.min(100, Math.round((cur / max) * 100));

        document.getElementById(`cap-${r}`).innerText = `${cur}/${max}`;
        document.getElementById(`pct-${r}`).innerText = `${pct}%`;

        document.getElementById(`heat-${r}`).style.width = `${pct}%`;
        // A barra tem a cor da prioridade; a percentagem muda de cor com a carga
        const pctEl = document.getElementById(`pct-${r}`);
        pctEl.style.color = pct > 85 ? 'var(--heat-critical)' : pct > 50 ? 'var(--heat-mid)' : '';
        setTxt(`equipa-${r}`, `${pessoalDoSector(r).length} / ${SECTORS[r].slots}`);
        pintarTempo(`tempo-${r}`, r);

        const espera = state.internamento.aguardam[r] || 0;
        const linhaCama = document.getElementById(`cama-${r}`);
        if (linhaCama) {
            linhaCama.hidden = espera === 0;
            linhaCama.textContent = `🛏️ ${espera} à espera de cama`;
        }

        const card = document.getElementById(`room-${r}`);
        if (pct >= 100) card.classList.add('overload');
        else card.classList.remove('overload');
    });

    renderizarEquipaServico();
    sinalizarObras(); // js/obras-ui.js

    // Fluxo do doente (separador Urgência ao vivo)
    setTxt('ops-admissao', state.flow.admissao);
    setTxt('ops-triagem', state.flow.triagem);
    pintarTempo('ops-espera-triagem', 'triagem');
    setTxt('farmacia-stock', `${Math.round(state.upgrades.pharmaStock)}%`);
    setTxt(
        'ops-urgencia',
        SALAS.reduce((t, r) => t + state.rooms[r].current, 0),
    );
    setTxt('ops-altas', state.turno.altas);
    setTxt('ops-internados', state.turno.internados);
    const tCama = tempoMedio('cama');
    setTxt('ops-cama', totalAguardamCama());
    const passoCama = document.getElementById('ops-cama')?.parentElement;
    if (passoCama) {
        const espera = tCama === null ? '—' : `${Math.floor(tCama / 60)}h${String(tCama % 60).padStart(2, '0')}`;
        passoCama.title = `Doentes à espera de cama de internamento (ocupam macas). Espera média neste turno: ${espera}`;
    }
    setTxt('ops-perdidos', state.turno.criticosPerdidos);

    // Métricas Táticas (separador Fluxo Tático)
    setTxt('flow-admissao', state.flow.admissao);
    setTxt('flow-triagem', state.flow.triagem);
    setTxt('flow-urgencia', state.rooms.reanima.current + state.rooms.laranja.current + state.rooms.amarelo.current);
    setTxt('flow-altas', state.flow.altas);
    setTxt('flow-internados', state.flow.internados);
    setTxt('sub-triagem', `${pessoalDoSector('triagem').length} enfermeiro(s) de triagem`);
    setTxt(
        'flow-ecg',
        equipAtivoDoSector('reanima')
            .concat(equipAtivoDoSector('laranja'))
            .filter((e) => e.tipo === 'ecg' || e.tipo === 'monitor').length,
    );
    setTxt('flow-img', state.equipment.filter((e) => e.tipo === 'imagiologia' && e.sector === 'mcdt' && !e.avariado).length);
    setTxt('flow-lab', pessoalDoSector('mcdt').length);
    const equipMcdt = equipAtivoDoSector('mcdt');
    setTxt('sub-lab', equipMcdt.length ? 'Equip.: ' + equipMcdt.map((e) => EQUIP_CATALOG[e.tipo].emoji).join(' ') : 'Equipamento: Padrão');

    renderizarObjetivoTurno(); // js/desafios-ui.js
    renderizarHistoriaPendente(); // js/historias-ui.js
    renderizarRede(); // js/rede-ui.js
    atualizarStatusCockpit();

    // Conselho Clínico da Direção
    const adviceBox = document.getElementById('tactical-advice-box');
    const alertas = alertasOperacionais();
    renderizarAlertas(alertas);
    const gargalo = atualizarGargalo();
    atualizarCenarioBadge();
    atualizarPrimeirosPassos();
    adviceBox.textContent = alertas.length
        ? alertas
              .slice(0, 4)
              .map((x) => `${NOME_GRAVIDADE[x.gravidade]}: ${x.titulo}. ${x.detalhe}`)
              .join(' · ')
        : `✅ Sem alertas. Recurso mais carregado: ${gargalo}`;

    // Mapa tático animado (constrói a planta se ainda não existir)
    if (typeof sincronizarMapa === 'function') sincronizarMapa();
}

// Equipa de serviço. Cada cartão fica no seu lugar e só muda por dentro quando algo muda:
// refeitos a cada passo, os cartões perdiam o clique, o foco do teclado e a dica do rato.
function renderizarEquipaServico() {
    const lista = document.getElementById('active-staff');
    while (lista.childElementCount > state.staff.length) lista.lastElementChild.remove();
    state.staff.forEach((s, i) => {
        const cartao = lista.children[i] || lista.appendChild(document.createElement('div'));
        const html = htmlCartaoEquipa(s);
        if (cartao.dataset.staff === String(s.id) && cartao._html === html) return;
        cartao._html = html;
        cartao.dataset.staff = s.id;
        cartao.className = `staff-mini${s.tarefeiro ? '' : ' clicavel'}${deServico(s) ? '' : ' staff-fora'}`;
        // Clicar abre a ficha (atributos, evolução, formação: js/ficha.js)
        cartao.tabIndex = s.tarefeiro ? -1 : 0;
        cartao.onclick = s.tarefeiro ? null : () => abrirFicha(s.id);
        cartao.onkeydown = s.tarefeiro ? null : (e) => e.key === 'Enter' && abrirFicha(s.id);
        cartao.innerHTML = html;
    });
}

function htmlCartaoEquipa(s) {
    const fadiga = Math.round(s.fatigue);
    const corFadiga = s.fatigue > 70 ? 'var(--heat-critical)' : s.fatigue > 40 ? 'var(--heat-mid)' : 'var(--heat-low)';
    return `
            <div class="pixel-avatar">${gerarPixelAvatarSVG(s.avatarIdx, s.role)}</div>
            <div class="staff-mini-info">
                <div class="staff-mini-name" title="${s.name} · ${s.spec} · exp ${s.exp}%${temAfinidade(s, s.assignedSector) ? ' · especialidade certa para o sector' : ''}${(s.perks || []).map((id) => (PERKS[id] ? ` · ${PERKS[id].emoji} ${PERKS[id].nome}` : '')).join('')}">${s.name}${s.tarefeiro ? '' : ` <span class="nota-mini ${classeNota(notaGlobal(s))}" title="Nota média dos atributos">${notaGlobal(s)}</span>${s.pedido ? ' <span title="Tem um pedido para o diretor">💬</span>' : ''}`}</div>
                <div class="staff-mini-sub">${s.escala === 'baixa' ? 'Baixa' : s.assignedSector ? `${NOME_SECTOR_CURTO[s.assignedSector]}${deServico(s) ? '' : ' · fora de turno'}` : 'Sem sector'} · fadiga ${fadiga}%${temAfinidade(s, s.assignedSector) ? ' · ★' : ''}</div>
                <div class="fatigue-bar"><div class="fatigue-fill" style="width:${fadiga}%; background:${corFadiga};"></div></div>
            </div>
        `;
}

// Hora do relógio (HH:MM) no momento atual do turno
function horaRelogio() {
    const total = horaInicioTurno() * 60 + state.shiftMinutes;
    const h = Math.floor(total / 60) % 24;
    return `${String(h).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

// Tempo médio de uma fila com a cor da meta (TEMPO_META): dentro, até ao dobro, acima
function pintarTempo(id, fila) {
    const el = document.getElementById(id);
    if (!el) return;
    const t = tempoMedio(fila);
    el.textContent = t === null ? '—' : t >= 60 ? `${Math.floor(t / 60)}h${String(t % 60).padStart(2, '0')}` : `${t} min`;
    const meta = TEMPO_META[fila];
    el.style.color = t === null ? '' : t <= meta ? 'var(--accent-emerald)' : t <= meta * 2 ? 'var(--heat-mid)' : 'var(--accent-rose)';
    el.title = `Meta: ${meta} min`;
}

function setTxt(id, v) {
    const el = document.getElementById(id);
    if (el) el.innerText = v;
}

function atualizarStatusCockpit() {
    const setStatus = (id, txt, cor) => {
        const el = document.getElementById(id);
        if (el) {
            el.style.color = cor;
            el.textContent = txt;
        }
    };
    const filaEntrada = state.flow.admissao + state.flow.triagem;
    setStatus(
        'status-sec-1',
        filaEntrada > 25 ? '● Congestionado' : filaEntrada > 10 ? '● Ativo' : '● Ótimo',
        filaEntrada > 25 ? 'var(--accent-rose)' : filaEntrada > 10 ? 'var(--heat-mid)' : 'var(--accent-emerald)',
    );
    const tec = pessoalDoSector('mcdt').length;
    setStatus('status-sec-2', tec > 0 ? '● Operacional' : '● Sem técnico', tec > 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)');
    const ocup = state.rooms.reanima.current + state.rooms.laranja.current + state.rooms.amarelo.current + state.rooms.verde.current;
    const capTotal = state.rooms.reanima.max + state.rooms.laranja.max + state.rooms.amarelo.max + state.rooms.verde.max;
    const r = capTotal ? ocup / capTotal : 0;
    setStatus(
        'status-sec-3',
        r > 0.85 ? '● Sobrelotado' : r > 0.5 ? '● Ativo' : '● Ótimo',
        r > 0.85 ? 'var(--accent-rose)' : r > 0.5 ? 'var(--heat-mid)' : 'var(--accent-emerald)',
    );
}

// --- LIGA SNS (tabela do mês, regra do prémio e meses anteriores) ---
let chaveRanking = '';
function renderizarRanking() {
    const tabela = classificacaoLiga();
    const chave = `${state.liga.mes}:${state.liga.turnoNoMes}:${tabela.map((h) => h.pts).join(',')}`;
    if (chave === chaveRanking) return;
    chaveRanking = chave;

    setTxt(
        'liga-mes',
        `mês ${state.liga.mes}${cenarioAtivo() ? '' : ` (${MESES[mesDoTurno()]})`} · turno ${state.liga.turnoNoMes} de ${LIGA.turnosPorMes}`,
    );
    const pct = (f) => `${Math.round(Math.abs(f - 1) * 100)}%`;
    setTxt(
        'liga-regra',
        `No fim do mês: ${LIGA.premio.lugares} primeiros +${pct(LIGA.premio.receita)} de financiamento no mês seguinte, ${LIGA.castigo.lugares} últimos −${pct(LIGA.castigo.receita)}`,
    );

    const tbody = document.getElementById('ranking-table-body');
    tbody.innerHTML = '';
    tabela.forEach((h, index) => {
        const tr = document.createElement('tr');
        const zona = index < LIGA.premio.lugares ? 'liga-premio' : index >= tabela.length - LIGA.castigo.lugares ? 'liga-castigo' : '';
        tr.className = [h.isPlayer ? 'highlight-player' : '', zona].filter(Boolean).join(' ');
        tr.innerHTML = `
            <td>#${index + 1}</td>
            <td>${h.name}</td>
            <td>${h.director}</td>
            <td>${h.turns}</td>
            <td>${h.v}</td>
            <td>${h.rep}%</td>
            <td><strong>${h.pts} pts</strong></td>
        `;
        tbody.appendChild(tr);
    });

    const res = document.getElementById('liga-resultados');
    res.innerHTML = state.liga.resultados.length
        ? [...state.liga.resultados]
              .reverse()
              .map((r) => {
                  const efeito =
                      r.receita > 1
                          ? ` · +${pct(r.receita)} de financiamento`
                          : r.receita < 1
                            ? ` · −${pct(r.receita)} de financiamento`
                            : '';
                  return `<li>Mês ${r.mes}: ${r.posicao}º de ${r.total}${efeito} · venceu ${r.vencedor}</li>`;
              })
              .join('')
        : '';
}

// Data do jogo no cabeçalho e épocas do ano no cartão "Próximas horas" (js/calendario.js)
function renderizarCalendario() {
    const semCalendario = !!cenarioAtivo();
    const dia = DIAS_SEMANA[Math.floor(state.turnCount / 2) % 7];
    const data = semCalendario ? dia : `${dia}, ${MESES[mesDoTurno()]}`;
    setTxt('data-jogo', ` · ${data}`);
    setTxt('data-cartao', data); // em ecrãs pequenos a data só cabe aqui
    const daqui = (n) => (n === 1 ? 'no turno a seguir' : `daqui a ${n} turnos`);
    const linha = (e, quando) =>
        `<li><span aria-hidden="true">${e.emoji}</span><div><strong>${e.nome}</strong> <small>${quando}</small><small>${descreverEpoca(e)}</small><small>${e.conselho}</small></div></li>`;
    const agora = epocasDoTurno().map((e) => linha(e, state.shiftRunning ? 'agora' : 'neste turno'));
    const depois = proximasEpocas()
        .slice(0, 2)
        .map(({ epoca, faltam }) => linha(epoca, daqui(faltam)));
    desenharSeMudou(
        'calendario-turno',
        semCalendario ? '' : [...agora, ...depois].join('') || `<li class="ficha-legenda">Sem datas especiais nos próximos dias.</li>`,
    );
}

// Previsão de doentes para o próximo turno (ou chegadas até agora, durante o turno)
function atualizarPrevisao() {
    let texto;
    if (state.shiftRunning) {
        texto = `Chegaram ${state.turno.chegadas || 0} doentes neste turno.`;
    } else {
        const p = preverAfluencia();
        const fatores = [`reputação ×${p.fatorReputacao.toLocaleString('pt-PT')}`];
        if (p.fatorModificadores !== 1) fatores.push(`gabinete ×${p.fatorModificadores.toLocaleString('pt-PT')}`);
        if (p.fatorCalendario !== 1) fatores.push(`época do ano ×${p.fatorCalendario.toLocaleString('pt-PT')}`);
        texto = `Previsão do próximo turno (${p.turnoDeDia ? 'dia' : 'noite'}): ${p.min}–${p.max} doentes, ~${p.esperado} esperados (${fatores.join(', ')}).`;
    }
    renderizarCalendario();
    setTxt('previsao-turno', texto);
    setTxt('previsao-escala', texto);
}

// --- GARGALO DOMINANTE (barra sob o cabeçalho, em todos os separadores) ---
// Devolve o texto mostrado, para o reutilizar nas recomendações do mapa.
function atualizarGargalo() {
    const g = gargaloDominante();
    if (g.carga === 0) {
        const vazio = 'Urgência sem doentes nem pressão. O primeiro gargalo aparece aqui quando o turno começar.';
        setTxt('gargalo-texto', vazio);
        const bar = document.getElementById('gargalo-bar');
        if (bar) bar.className = 'gargalo-bar';
        return vazio;
    }
    let txt = `${g.nome}: ${g.motivo}`;
    if (g.minutosAteCheio === 0) txt += ' · sala cheia';
    else if (g.minutosAteCheio !== null && g.minutosAteCheio <= 120) txt += ` · enche dentro de ~${g.minutosAteCheio} min`;
    txt += ` (carga ${Math.round(g.carga * 100)}%)`;
    const bar = document.getElementById('gargalo-bar');
    if (bar) {
        bar.className = `gargalo-bar${g.gravidade ? ` gargalo-${g.gravidade}` : ''}`;
        setTxt('gargalo-texto', g.gravidade ? txt : `Sem gargalo crítico. Mais carregado: ${txt}`);
    }
    return txt;
}

// --- PRIMEIROS PASSOS (só antes do 1.º turno; destaca Recrutamento e Alocação no menu) ---
function primeirosPassosFechados() {
    try {
        return localStorage.getItem('sns_primeiros_passos') === 'fechado';
    } catch (e) {
        return false;
    }
}

function atualizarPrimeirosPassos() {
    const cartao = document.getElementById('primeiros-passos');
    if (!cartao) return;
    const visivel = state.turnCount === 0 && !state.shiftRunning && !primeirosPassosFechados();
    cartao.hidden = !visivel;
    for (const id of ['mercado']) {
        const btn = document.querySelector(`.tab-btn[onclick="switchTab('${id}')"]`);
        if (btn) btn.classList.toggle('nav-destaque', visivel);
    }
}

function fecharPrimeirosPassos() {
    try {
        localStorage.setItem('sns_primeiros_passos', 'fechado');
    } catch (e) {}
    atualizarPrimeirosPassos();
}

// Cabeçalho: cenário em curso
function atualizarCenarioBadge() {
    const el = document.getElementById('cenario-badge');
    if (!el) return;
    const c = cenarioAtivo();
    el.hidden = !c;
    if (c) el.textContent = `${c.emoji} ${c.nome} · turno ${state.cenario.jogados + 1} de ${c.turnos}`;
}

// Atalhos 1–4 para as quatro áreas principais. Não intercepta escrita nem controlos.
document.addEventListener('keydown', (event) => {
    if (janelaAberta() || event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
    const target = event.target;
    if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]'))
    )
        return;
    const tabs = { 1: 'simulacao', 2: 'gabinete', 3: 'mercado', 4: 'ranking' };
    const tabId = tabs[event.key];
    if (!tabId) return;
    const button = document.querySelector(`.nav-list .tab-btn[onclick="switchTab('${tabId}')"]`);
    if (!button || button.hidden) return;
    event.preventDefault();
    switchTab(tabId);
});
