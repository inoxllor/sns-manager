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

function mudarTema(tema) {
    if (tema === 'theme-comando' || !TEMAS.includes(tema)) tema = 'theme-noite';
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
    }
    if (tabId === 'gabinete') {
        renderizarGabinete();
        atualizarSelectsLideranca();
        renderizarEscala();
    }
    if (VISTA_DA_SECCAO[pedido]) mudarVistaUrgencia(VISTA_DA_SECCAO[pedido]);
    if (tabId !== pedido) document.getElementById(`tab-${pedido}`)?.scrollIntoView({ block: 'start' });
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

function mostrarToast(msg) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
}

function logConsole(msg, tipo = '') {
    const box = document.getElementById('console-log');
    const hora = new Date().toLocaleTimeString('pt-PT');
    const div = document.createElement('div');
    if (tipo) div.className = `log-${tipo}`;
    div.innerHTML = `[${hora}] ${msg}`;
    box.appendChild(div);
    const ultimo = document.getElementById('registo-ultimo');
    if (ultimo) ultimo.textContent = msg.trim(); // última linha, visível com o registo recolhido
    box.scrollTop = box.scrollHeight;
}

// --- ATUALIZAÇÃO DA INTERFACE (UI) ---
function atualizarUI() {
    sincronizarControlosTurno();
    atualizarDisponibilidadeGestao();
    document.getElementById('director-name-display').innerText = state.directorName;
    document.getElementById('hospital-name-display').innerText = state.hospitalName;
    document.getElementById('director-avatar-display').innerHTML = gerarPixelAvatarSVG(state.selectedAvatar);

    document.getElementById('b-val').innerText = `€${state.budget.toLocaleString()}`;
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
    const nAssuntos = state.gabinete.caixa.length + pedidosPendentes().length + (state.imprensa.conferencia ? 1 : 0);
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

    const horas = Math.floor(state.shiftMinutes / 60)
        .toString()
        .padStart(2, '0');
    const mins = (state.shiftMinutes % 60).toString().padStart(2, '0');
    const relogio = horaRelogio();
    document.getElementById('t-val').innerText = relogio;
    setTxt('turno-tipo', horaInicioTurno() === AFLUENCIA.inicioTurnoDia ? 'dia' : 'noite');
    const progresso = document.getElementById('shift-progress-fill');
    if (progresso) progresso.style.width = `${Math.min(100, (state.shiftMinutes / state.shiftDuration) * 100)}%`;
    setTxt('kpi-altas', state.turno.altas);
    setTxt(
        'progressao-resumo',
        `Progressão: ${state.progressao.turnosSeguros}/${PROGRESSAO.desbloqueios.imprensa} turnos seguros · ${state.progressao.desbloqueados.length}/4 sistemas desbloqueados`,
    );
    // Posição na liga no cabeçalho (antes só mudava ao abrir o separador Liga)
    setTxt('ranking-pos-val', `${posicaoJogador()}º`);
    atualizarPrevisao();
    if (document.getElementById('tab-ranking')?.classList.contains('active')) {
        renderizarRanking();
        renderizarIndicadores();
    }

    // Relógio + progresso do turno no separador Fluxo Tático
    const emProrrogacao = state.shiftRunning && state.shiftMinutes >= state.shiftDuration;
    const clk = document.getElementById('ed-clock');
    if (clk) {
        clk.textContent = emProrrogacao ? `⏱️ 12:00 / 12:00 · ⏳ PRORROGAÇÃO` : `⏱️ ${horas}:${mins} / 12:00`;
        clk.classList.toggle('running', state.shiftRunning);
    }
    const pf = document.getElementById('ed-progress-fill');
    if (pf) pf.style.width = Math.min(100, (state.shiftMinutes / state.shiftDuration) * 100) + '%';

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

    // Equipa de serviço (cartões compactos)
    const activeStaffDiv = document.getElementById('active-staff');
    activeStaffDiv.innerHTML = '';
    state.staff.forEach((s) => {
        const fadiga = Math.round(s.fatigue);
        const corFadiga = s.fatigue > 70 ? 'var(--heat-critical)' : s.fatigue > 40 ? 'var(--heat-mid)' : 'var(--heat-low)';
        const div = document.createElement('div');
        div.className = 'staff-mini';
        if (!s.tarefeiro) {
            // Clicar abre a ficha (atributos, evolução, formação: js/ficha.js)
            div.classList.add('clicavel');
            div.tabIndex = 0;
            div.onclick = () => abrirFicha(s.id);
            div.onkeydown = (e) => {
                if (e.key === 'Enter') abrirFicha(s.id);
            };
        }
        div.innerHTML = `
            <div class="pixel-avatar">${gerarPixelAvatarSVG(s.avatarIdx, s.role)}</div>
            <div class="staff-mini-info">
                <div class="staff-mini-name" title="${s.name} · ${s.spec} · exp ${s.exp}%${temAfinidade(s, s.assignedSector) ? ' · especialidade certa para o sector' : ''}${(s.perks || []).map((id) => (PERKS[id] ? ` · ${PERKS[id].emoji} ${PERKS[id].nome}` : '')).join('')}">${s.name}${s.tarefeiro ? '' : ` <span class="nota-mini ${classeNota(notaGlobal(s))}" title="Nota média dos atributos">${notaGlobal(s)}</span>${s.pedido ? ' <span title="Tem um pedido para o diretor">💬</span>' : ''}`}</div>
                <div class="staff-mini-sub">${s.escala === 'baixa' ? 'Baixa' : s.assignedSector ? `${NOME_SECTOR_CURTO[s.assignedSector]}${deServico(s) ? '' : ' · fora de turno'}` : 'Sem sector'} · fadiga ${fadiga}%${temAfinidade(s, s.assignedSector) ? ' · ★' : ''}</div>
                <div class="fatigue-bar"><div class="fatigue-fill" style="width:${fadiga}%; background:${corFadiga};"></div></div>
            </div>
        `;
        activeStaffDiv.appendChild(div);
    });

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
    // Fluxo horizontal junto ao mapa: contagens sincronizadas com o motor.
    setTxt('flow-stage-admissao', state.flow.admissao);
    setTxt('flow-stage-triagem', state.flow.triagem);
    setTxt('flow-stage-reanima', state.rooms.reanima.current);
    setTxt('flow-stage-laranja', state.rooms.laranja.current);
    setTxt('flow-stage-amarelo', state.rooms.amarelo.current);
    setTxt('flow-stage-verde', state.rooms.verde.current);
    setTxt('flow-stage-altas', state.flow.altas);
    setTxt('flow-stage-camas', state.flow.internados);
    setTxt('sub-triagem', `${pessoalDoSector('triagem').length} enfermeiro(s) de triagem`);
    setTxt(
        'flow-ecg',
        equipDoSector('reanima')
            .concat(equipDoSector('laranja'))
            .filter((e) => e.tipo === 'ecg' || e.tipo === 'monitor').length,
    );
    setTxt('flow-img', state.equipment.filter((e) => e.tipo === 'imagiologia' && e.sector === 'mcdt').length);
    setTxt('flow-lab', pessoalDoSector('mcdt').length);
    const equipMcdt = equipDoSector('mcdt');
    setTxt('sub-lab', equipMcdt.length ? 'Equip.: ' + equipMcdt.map((e) => EQUIP_CATALOG[e.tipo].emoji).join(' ') : 'Equipamento: Padrão');

    atualizarStatusCockpit();

    // Conselho Clínico da Direção
    const adviceBox = document.getElementById('tactical-advice-box');
    const avisos = [];
    Object.keys(SECTORS).forEach((secId) => {
        if (pessoalDoSector(secId).length === 0) avisos.push(`Sem ${SECTORS[secId].papelReq} em ${secId.toUpperCase()}`);
    });
    SALAS.forEach((sala) => {
        if (state.rooms[sala].max > 0 && state.rooms[sala].current >= state.rooms[sala].max)
            avisos.push(`${sala.toUpperCase()} em sobrelotação`);
    });
    renderizarAlertas(avisos);
    const gargalo = atualizarGargalo();
    atualizarCenarioBadge();
    atualizarPrimeirosPassos();
    if (!avisos.length) {
        adviceBox.textContent = `✅ Sem alertas. Recurso mais carregado: ${gargalo}`;
    } else {
        adviceBox.innerHTML =
            `⚠️ <strong style="color:var(--accent-rose);">${avisos.length} alerta(s):</strong> ` + avisos.slice(0, 4).join(' · ');
    }

    // Mapa tático animado (constrói a planta se ainda não existir)
    if (typeof sincronizarMapa === 'function') sincronizarMapa();
}

// Coluna de alertas do separador Urgência ao vivo
function renderizarAlertas(avisos) {
    const lista = document.getElementById('ops-alertas');
    if (!lista) return;
    const itens = avisos.map((txt) => ({ txt, classe: 'alert-grave' }));
    state.staff
        .filter((p) => p.fatigue > 70)
        .forEach((p) => {
            itens.push({ txt: `${p.name} com fadiga a ${Math.round(p.fatigue)}%`, classe: 'alert-grave' });
        });
    if (state.upgrades.pharmaStock < 40)
        itens.push({
            txt: `Farmácia: stock a ${Math.round(state.upgrades.pharmaStock)}%`,
            classe: state.upgrades.pharmaStock <= 0 ? 'alert-grave' : '',
        });
    if (state.flow.admissao + state.flow.triagem > 15)
        itens.push({ txt: `${state.flow.admissao + state.flow.triagem} doentes à espera na entrada`, classe: '' });

    const n = document.getElementById('ops-alertas-n');
    n.textContent = itens.length;
    n.classList.toggle('has-alerts', itens.length > 0);
    lista.innerHTML = itens.length
        ? itens.map((i) => `<li class="${i.classe}">${i.txt}</li>`).join('')
        : '<li class="alert-ok">Operações estáveis</li>';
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

    setTxt('liga-mes', `mês ${state.liga.mes} · turno ${state.liga.turnoNoMes} de ${LIGA.turnosPorMes}`);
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

// Previsão de doentes para o próximo turno (ou chegadas até agora, durante o turno)
function atualizarPrevisao() {
    let texto;
    if (state.shiftRunning) {
        texto = `Chegaram ${state.turno.chegadas || 0} doentes neste turno.`;
    } else {
        const p = preverAfluencia();
        const fatores = [`reputação ×${p.fatorReputacao.toLocaleString('pt-PT')}`];
        if (p.fatorModificadores !== 1) fatores.push(`gabinete ×${p.fatorModificadores.toLocaleString('pt-PT')}`);
        texto = `Previsão do próximo turno (${p.turnoDeDia ? 'dia' : 'noite'}): ${p.min}–${p.max} doentes, ~${p.esperado} esperados (${fatores.join(', ')}).`;
    }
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

// --- RELATÓRIO DE FECHO DE TURNO (receitas, custos e comparação com o turno anterior) ---
let ultimoRelatorio = null;

function relatorioAuto() {
    try {
        return localStorage.getItem('sns_relatorio_auto') !== '0';
    } catch (e) {
        return true;
    }
}

function setRelatorioAuto(v) {
    try {
        localStorage.setItem('sns_relatorio_auto', v ? '1' : '0');
    } catch (e) {}
}

// Chamado por concluirTurno() (js/turno.js) com o relatório de fecharTurno()
function mostrarRelatorioTurno(r) {
    const pedidosMCDT = [...state.mcdt.fila, ...state.mcdt.emCurso];
    const resultadosMCDT = Object.values(state.mcdt.resultados).reduce(
        (total, sala) => ({
            laboratorio: total.laboratorio + sala.laboratorio,
            imagem: total.imagem + sala.imagem,
        }),
        { laboratorio: 0, imagem: 0 },
    );
    r.mcdtResumo = {
        emFila: state.mcdt.fila.length,
        emCurso: state.mcdt.emCurso.length,
        atrasados: pedidosMCDT.filter((pedido) => pedido.alertaAtraso).length,
        maiorEspera: pedidosMCDT.reduce((maior, pedido) => Math.max(maior, (pedido.passosEspera || 0) * 15), 0),
        concluidos: state.mcdt.concluidos,
        resultados: resultadosMCDT,
    };
    ultimoRelatorio = r;
    // Fim de cenário: entra nos recordes do browser e o relatório abre sempre
    if (r.cenario?.terminado && r.cenario.posicao === undefined) {
        r.cenario.posicao = registarRecorde(r.cenario.id, {
            pontos: r.cenario.pontuacao.total,
            diretor: state.directorName,
            hospital: state.hospitalName,
            data: new Date().toLocaleDateString('pt-PT'),
        });
        abrirRelatorio();
        return;
    }
    const btn = document.getElementById('btn-ultimo-relatorio');
    if (btn) btn.hidden = false;
    // Fim de época (objetivos da tutela): o relatório abre sempre
    if (relatorioAuto() || r.tutela?.fimDeEpoca) abrirRelatorio();
}

function abrirRelatorio() {
    if (!ultimoRelatorio) return;
    document.getElementById('relatorio-conteudo').innerHTML = htmlRelatorio(ultimoRelatorio, compararComTurnoAnterior());
    document.getElementById('chk-relatorio-auto').checked = relatorioAuto();
    const ov = document.getElementById('relatorio-overlay');
    ov.hidden = false;
    ov.querySelector('.btn-success').focus({ preventScroll: true });
    ov.querySelector('.relatorio-card').scrollTop = 0;
}

function fecharRelatorio() {
    document.getElementById('relatorio-overlay').hidden = true;
}

const euros = (v) => `${v < 0 ? '−' : ''}€${Math.abs(Math.round(v)).toLocaleString('pt-PT')}`;

// Variação face ao turno anterior. melhor: 'mais' (subir é bom), 'menos' (descer é bom) ou null (neutro)
function htmlVariacao(delta, melhor, formato = (v) => v.toLocaleString('pt-PT')) {
    if (delta === null || delta === undefined) return '<td class="rel-var">—</td>';
    if (delta === 0) return '<td class="rel-var">=</td>';
    const bom = melhor === null ? null : delta > 0 === (melhor === 'mais');
    const classe = bom === null ? '' : bom ? 'rel-bom' : 'rel-mau';
    return `<td class="rel-var ${classe}">${delta > 0 ? '+' : '−'}${formato(Math.abs(delta))}</td>`;
}

function htmlMcdtResumo(mcdt) {
    if (!mcdt) return '';
    const pendentes = mcdt.emFila + mcdt.emCurso;
    const totalResultados = mcdt.resultados.laboratorio + mcdt.resultados.imagem;
    return `
        <section class="rel-mcdt">
            <h3>🔬 Circuito MCDT no fecho do turno</h3>
            <div class="rel-grelha">
                <p><strong>${pendentes}</strong> pedido(s) pendente(s) · ${mcdt.emFila} em fila · ${mcdt.emCurso} em processamento</p>
                <p><strong>${mcdt.atrasados}</strong> pedido(s) com alerta de atraso · maior espera ${mcdt.maiorEspera} min</p>
                <p><strong>${mcdt.concluidos}</strong> exame(s) concluído(s) desde o início da partida</p>
                <p><strong>${totalResultados}</strong> resultado(s) disponíveis · análises ${mcdt.resultados.laboratorio} · imagiologia ${mcdt.resultados.imagem}</p>
            </div>
            <small>Os atrasos são indicadores operacionais e não significam, por si só, dano clínico. Os resultados continuam agregados por sala.</small>
        </section>`;
}

function htmlRelatorio(r, cmp) {
    const ind = r.indicadores;
    const ant = cmp?.anterior;
    const d = cmp?.delta || {};
    const linhaPL = (rotulo, valor, sub = '') =>
        valor ? `<tr><td>${rotulo}${sub ? ` <small>${sub}</small>` : ''}</td><td class="rel-num">${euros(valor)}</td></tr>` : '';
    const extras = [
        r.horasExtra ? `horas extra ${euros(r.horasExtra)}` : '',
        r.custoTarefeiros ? `tarefeiros ${euros(r.custoTarefeiros)}` : '',
    ]
        .filter(Boolean)
        .join(' · ');
    const receitas = [
        linhaPL('Financiamento base', r.receitaBase),
        linhaPL(`Altas (${ind.altas})`, r.receitaAltas),
        linhaPL(`Internamentos (${ind.internados})`, r.receitaInt),
        linhaPL('Bónus de reputação', r.bonusRep),
    ].join('');
    const custos = [
        linhaPL(`Salários (${r.deServico} de serviço)`, r.totalSalarios, extras ? `inclui ${extras}` : ''),
        linhaPL('Funcionamento', r.custoFuncionamento),
        linhaPL('Penalização de reputação', r.penalRep),
        linhaPL(`Multas: mortes (${ind.criticosPerdidos})`, r.multas),
        linhaPL(`Eventos adversos (${r.eventosAdversos})`, r.custoEventos),
        linhaPL('Doentes à espera de cama', r.custoEsperaCama, 'cuidados na urgência por hora de espera'),
    ].join('');

    const valor = (v, fmt = (x) => x.toLocaleString('pt-PT')) => (v === null || v === undefined ? '—' : fmt(v));
    const min = (t) => (t === null || t === undefined ? '—' : `${t} min`);
    const linhaCmp = (rotulo, atual, anterior, delta, melhor, fmt) =>
        `<tr><td>${rotulo}</td><td class="rel-num">${valor(atual, fmt)}</td><td class="rel-num">${ant ? valor(anterior, fmt) : '—'}</td>${htmlVariacao(delta, melhor, fmt)}</tr>`;
    const tempoCor = (k, nome) => {
        const t = ind.tempos?.[k];
        const meta = TEMPO_META[k];
        const classe = t === null || t === undefined ? '' : t <= meta ? 'rel-bom' : 'rel-mau';
        return `<tr><td>${nome} <small>meta ${meta} min</small></td><td class="rel-num ${classe}">${min(t)}</td><td class="rel-num">${ant ? min(ant.tempos?.[k]) : '—'}</td>${htmlVariacao(d.tempos?.[k], 'menos', (x) => `${x} min`)}</tr>`;
    };
    const comparacao = [
        linhaCmp('Chegadas', ind.chegadas, ant?.chegadas, d.chegadas, null),
        linhaCmp('Altas', ind.altas, ant?.altas, d.altas, 'mais'),
        linhaCmp('Saldo do turno', ind.saldo, ant?.saldo, d.saldo, 'mais', euros),
        linhaCmp('Reputação', ind.reputacao, ant?.reputacao, d.reputacao, 'mais', (x) => `${x}%`),
        linhaCmp('Fadiga média (fim do turno)', ind.fadiga, ant?.fadiga, d.fadiga, 'menos', (x) => `${x}%`),
        linhaCmp('Eventos adversos', ind.erros, ant?.erros, d.erros, 'menos'),
        linhaCmp('Mortes', ind.criticosPerdidos, ant?.criticosPerdidos, d.criticosPerdidos, 'menos'),
        linhaCmp('Posição na Liga', ind.posicao, ant?.posicao, d.posicao, 'menos', (x) => `${x}º`),
        linhaCmp('🛏️ Espera por cama (média)', ind.tempos?.cama, ant?.tempos?.cama, d.tempos?.cama, 'menos', (x) => `${x} min`),
        tempoCor('triagem', 'Espera à entrada'),
        tempoCor('reanima', '🔴 Reanimação'),
        tempoCor('laranja', '🟠 Laranjas'),
        tempoCor('amarelo', '🟡 Amarelos'),
        tempoCor('verde', '🟢 Verdes'),
    ].join('');

    const avisos = [];
    if (r.baixasNovas) avisos.push(`🤒 ${r.baixasNovas} baixa(s) nova(s) por fadiga. Vê a escala em Liderança e escalas.`);
    if (r.fadigaFimTurno > ESCALA.baixaLimiar)
        avisos.push(`😴 Fadiga média de ${r.fadigaFimTurno}% no fim do turno: risco de mais baixas.`);
    if (r.liga) {
        avisos.push(
            `🏆 Liga SNS: ${r.liga.pontos >= 0 ? '+' : ''}${r.liga.pontos} pts${r.liga.eficaz ? ' (turno eficaz)' : ''} · ${r.liga.posicao}º lugar`,
        );
        if (r.liga.fimDeMes) avisos.push(`🏁 Fim do mês ${r.liga.fimDeMes.mes}: ${r.liga.fimDeMes.posicao}º de ${r.liga.fimDeMes.total}.`);
    }
    if (r.aguardamCama) avisos.push(`🛏️ ${r.aguardamCama} doente(s) à espera de cama no fim do turno, a ocupar macas.`);
    if (r.assuntosNovos) avisos.push(`📨 ${r.assuntosNovos} assunto(s) novo(s) no Gabinete.`);

    const turnoTipo = r.horaInicio === AFLUENCIA.inicioTurnoDia ? 'dia' : 'noite';
    const htmlCenario =
        (r.tutela?.fimDeEpoca ? htmlEpocaRelatorio(r.tutela.fimDeEpoca) : '') + (r.cenario ? htmlCenarioRelatorio(r.cenario) : '');
    return `
        ${htmlCenario}
        ${htmlMcdtResumo(r.mcdtResumo)}
        <p class="rel-sub">Turno ${ind.turno} (${turnoTipo}) · ${ind.chegadas} chegadas · ${ind.altas} altas · ${ind.internados} internamentos</p>
        <div class="rel-grelha">
            <table class="rel-tabela"><caption>Receitas</caption>${receitas}<tr class="rel-total"><td>Total</td><td class="rel-num">${euros(r.receitaTotal)}</td></tr></table>
            <table class="rel-tabela"><caption>Custos</caption>${custos}<tr class="rel-total"><td>Total</td><td class="rel-num">${euros(r.custosTotal)}</td></tr></table>
        </div>
        <p class="rel-saldo ${r.saldoTurno >= 0 ? 'rel-bom' : 'rel-mau'}">Saldo do turno: ${r.saldoTurno >= 0 ? '+' : ''}${euros(r.saldoTurno)} · Tesouraria ${euros(ind.tesouraria)}</p>
        <table class="rel-tabela rel-cmp"><caption>Comparação com o turno anterior</caption>
            <tr><th></th><th>Este turno</th><th>Anterior</th><th>Variação</th></tr>${comparacao}
        </table>
        ${avisos.length ? `<ul class="rel-avisos">${avisos.map((a) => `<li>${a}</li>`).join('')}</ul>` : ''}`;
}

// Bloco do cenário no relatório: progresso ou, no fim, a pontuação com as parcelas e o lugar nos recordes
const NOME_PARCELA = {
    altas: 'Altas',
    internados: 'Internamentos',
    reputacao: 'Reputação final',
    saldo: 'Saldo acumulado',
    mortes: 'Mortes',
    erros: 'Eventos adversos',
    baixas: 'Baixas por exaustão',
    atraso: 'Atrasos nos Laranjas',
};
function htmlCenarioRelatorio(c) {
    if (!c.terminado) return `<p class="rel-cenario">${c.emoji} Cenário ${c.nome}: turno ${c.jogados} de ${c.turnos}</p>`;
    const parcelas = Object.entries(c.pontuacao.parcelas)
        .filter(([, v]) => v !== 0)
        .map(
            ([k, v]) =>
                `<tr><td>${NOME_PARCELA[k] || k}</td><td class="rel-num ${v >= 0 ? 'rel-bom' : 'rel-mau'}">${v > 0 ? '+' : ''}${v}</td></tr>`,
        )
        .join('');
    const lugar = c.posicao ? `${c.posicao}º lugar nos recordes deste browser` : 'fora dos 5 melhores deste browser';
    return `<div class="rel-cenario-fim">
        <h2>${c.emoji} Cenário ${c.nome} concluído: ${c.pontuacao.total} pontos</h2>
        <p>${lugar}. O jogo continua em carreira livre.</p>
        <table class="rel-tabela">${parcelas}</table>
    </div>`;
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
