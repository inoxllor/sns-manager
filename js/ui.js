// --- INTERFACE: avatares, temas, separadores, toasts, consola, painel principal e ranking ---

// --- GERADOR DE 33 AVATARES EM PIXEL ART ---
function gerarPixelAvatarSVG(idx) {
    const paletasCabelo = ['#4a3728', '#1a1a1a', '#d4a373', '#8d5b4c', '#e76f51', '#2b2d42', '#e9c46a'];
    const paletasPele = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#523318'];
    const roupas = ['#06b6d4', '#10b981', '#6366f1', '#f43f5e', '#ec4899', '#8b5cf6', '#3b82f6'];

    const hair = paletasCabelo[idx % paletasCabelo.length];
    const skin = paletasPele[idx % paletasPele.length];
    const cloth = roupas[idx % roupas.length];
    const tieneOculos = idx % 3 === 0;
    const tieneEstetoscopio = idx % 2 === 0;

    return `
    <svg viewBox="0 0 16 16" width="100%" height="100%" style="image-rendering: pixelated;">
        <rect width="16" height="16" fill="#111827"/>
        <rect x="3" y="1" width="10" height="4" fill="${hair}"/>
        <rect x="4" y="5" width="8" height="6" fill="${skin}"/>
        <rect x="5" y="7" width="2" height="2" fill="#000"/>
        <rect x="9" y="7" width="2" height="2" fill="#000"/>
        ${tieneOculos ? '<rect x="4" y="6" width="8" height="3" fill="none" stroke="#64748b" stroke-width="0.8"/>' : ''}
        <rect x="2" y="11" width="12" height="5" fill="${cloth}"/>
        ${tieneEstetoscopio ? '<path d="M5 11 v3 h6 v-3" fill="none" stroke="#f59e0b" stroke-width="0.8"/>' : ''}
    </svg>`;
}

function inicializarPickerAvatares() {
    const picker = document.getElementById('avatar-picker');
    picker.innerHTML = '';
    for (let i = 0; i < 33; i++) {
        const div = document.createElement('div');
        div.className = `avatar-option ${i === state.selectedAvatar ? 'selected' : ''}`;
        div.innerHTML = gerarPixelAvatarSVG(i);
        div.onclick = () => {
            document.querySelectorAll('.avatar-option').forEach((el) => el.classList.remove('selected'));
            div.classList.add('selected');
            state.selectedAvatar = i;
        };
        picker.appendChild(div);
    }
}

// --- GESTÃO DE TEMAS E INTERFACE ---
function mudarTema(tema) {
    document.body.className = tema;
    state.theme = tema;
    document.getElementById('select-theme').value = tema;
    document.getElementById('theme-selector-ingame').value = tema;
}

function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach((btn) => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));

    const targetContent = document.getElementById(`tab-${tabId}`);
    if (targetContent) targetContent.classList.add('active');

    const activeBtn = Array.from(document.querySelectorAll('.tab-btn')).find((b) => b.getAttribute('onclick').includes(tabId));
    if (activeBtn) activeBtn.classList.add('active');

    if (tabId === 'alocacao') renderizarFormularioAlocacao();
    if (tabId === 'mercado') renderizarMercado();
    if (tabId === 'ranking') {
        renderizarRanking();
        renderizarIndicadores();
    }
    if (tabId === 'gabinete') renderizarGabinete();
    if (tabId === 'lideranca') {
        atualizarSelectsLideranca();
        renderizarEscala();
    }
    if (tabId === 'tactical') inicializarMapa();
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
    box.scrollTop = box.scrollHeight;
}

// --- ATUALIZAÇÃO DA INTERFACE (UI) ---
function atualizarUI() {
    document.getElementById('director-name-display').innerText = state.directorName;
    document.getElementById('hospital-name-display').innerText = state.hospitalName;
    document.getElementById('director-avatar-display').innerHTML = gerarPixelAvatarSVG(state.selectedAvatar);

    document.getElementById('b-val').innerText = `€${state.budget.toLocaleString()}`;
    document.getElementById('rep-val').innerText = `${Math.round(state.reputation)}%`;
    const nAssuntos = state.gabinete.caixa.length;
    const badge = document.getElementById('gabinete-n');
    badge.innerText = nAssuntos;
    badge.classList.toggle('has-alerts', nAssuntos > 0);
    if (document.getElementById('tab-gabinete').classList.contains('active')) renderizarGabinete();
    if (document.getElementById('tab-lideranca').classList.contains('active')) renderizarEscala();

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
        div.innerHTML = `
            <div class="pixel-avatar">${gerarPixelAvatarSVG(s.avatarIdx)}</div>
            <div class="staff-mini-info">
                <div class="staff-mini-name" title="${s.name} · ${s.spec} · exp ${s.exp}%${temAfinidade(s, s.assignedSector) ? ' · especialidade certa para o sector' : ''}${(s.perks || []).map((id) => (PERKS[id] ? ` · ${PERKS[id].emoji} ${PERKS[id].nome}` : '')).join('')}">${s.name}</div>
                <div class="staff-mini-sub">${s.assignedSector ? NOME_SECTOR_CURTO[s.assignedSector] : { folga: 'Folga', baixa: 'Baixa' }[estadoEscala(s)] || 'Sem sector'} · fadiga ${fadiga}%${temAfinidade(s, s.assignedSector) ? ' · ★' : ''}</div>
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
    if (!avisos.length) {
        adviceBox.innerHTML = `✅ Operações estáveis. Rácios clínicos dentro dos parâmetros normativos do SNS.`;
    } else {
        adviceBox.innerHTML =
            `⚠️ <strong style="color:var(--accent-rose);">${avisos.length} alerta(s):</strong> ` + avisos.slice(0, 4).join(' · ');
    }

    // Mapa tático animado (se o separador já foi aberto)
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
