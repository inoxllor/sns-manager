// ============================================================
//  MAPA TÁTICO ANIMADO DO SERVIÇO DE URGÊNCIA (estilo manager)
// ============================================================
// Zonas em coordenadas percentuais (x,y = canto superior esquerdo; w,h = dimensão)
const PLANTA_LARGA = {
    entrada: { x: 1.5, y: 27, w: 15, h: 40, label: 'Entrada' },
    triagem: { x: 18.5, y: 27, w: 15, h: 40, label: 'Triagem' },
    reanima: { x: 37, y: 3, w: 29, h: 20, label: 'Reanimação' },
    laranja: { x: 37, y: 25, w: 29, h: 20, label: 'Laranja' },
    amarelo: { x: 37, y: 47, w: 29, h: 20, label: 'Amarelo' },
    verde: { x: 37, y: 69, w: 29, h: 20, label: 'Verde' },
    mcdt: { x: 69.5, y: 3, w: 29, h: 27, label: 'MCDT' },
    altas: { x: 69.5, y: 33, w: 29, h: 25, label: 'Altas' },
    pessoal: { x: 69.5, y: 61, w: 29, h: 28, label: 'Sala de Pessoal' },
};
// Ecrã estreito: as mesmas nove áreas em duas colunas, com um corredor ao centro
const PLANTA_ESTREITA = {
    entrada: { x: 2, y: 1.5, w: 46, h: 16 },
    triagem: { x: 52, y: 1.5, w: 46, h: 16 },
    reanima: { x: 2, y: 20, w: 46, h: 17 },
    laranja: { x: 52, y: 20, w: 46, h: 17 },
    amarelo: { x: 2, y: 39.5, w: 46, h: 17 },
    verde: { x: 52, y: 39.5, w: 46, h: 17 },
    mcdt: { x: 2, y: 59, w: 46, h: 17 },
    altas: { x: 52, y: 59, w: 46, h: 17 },
    pessoal: { x: 2, y: 78.5, w: 96, h: 18 },
};
for (const id of Object.keys(PLANTA_ESTREITA)) PLANTA_ESTREITA[id].label = PLANTA_LARGA[id].label;
const LARGURA_PLANTA_ESTREITA = 700; // px de mapa abaixo dos quais se usa a planta estreita
let MAP_ZONES = PLANTA_LARGA;

const COR_TRIAGEM = {
    reanima: '#ef4444',
    laranja: '#f97316',
    amarelo: '#eab308',
    verde: '#22c55e',
    entrada: '#94a3b8',
    triagem: '#38bdf8',
    altas: '#a3e635',
};
const COR_STAFF = { medico: '#06b6d4', enfermeiro: '#10b981', tecnico: '#6366f1', auxiliar: '#f43f5e' };
const NOME_ROLE = { medico: 'Médico', enfermeiro: 'Enfermeiro', tecnico: 'Técnico', auxiliar: 'Auxiliar' };

const MAX_DOTS_ZONA = 14; // limite visual de pontos por zona
// Velocidades em % do mapa por segundo (constantes; sem aceleração). Reanimação e
// Laranja são mais rápidas (urgência); as restantes salas são mais casuais.
const VEL_D_URG = 24,
    VEL_D_CASUAL = 12; // doentes
const VEL_S_URG = 17,
    VEL_S_CASUAL = 9; // profissionais
const VEL_DOENTE = VEL_D_CASUAL; // valor de recurso (fallback)
const VEL_STAFF = VEL_S_CASUAL;
function velDoenteZona(z) {
    return z === 'reanima' || z === 'laranja' ? VEL_D_URG : VEL_D_CASUAL;
}
function velStaffSetor(s) {
    return s === 'reanima' || s === 'laranja' ? VEL_S_URG : VEL_S_CASUAL;
}

// "Passinhos": pequena oscilação vertical (cima-e-baixo) para simular a passada
const PASSO_LEN = 1.6; // comprimento (% do mapa) de meia passada
const PASSO_AMP = 0.18; // amplitude vertical da passada (muito subtil)

const TOQUE_RAIO = 3.2; // distância (% do mapa) a que um profissional "toca" um doente
const TOQUE_TIMEOUT = 7000; // ms máximos que um doente espera pelo toque antes de transitar na mesma
// O limite acompanha a velocidade: a 4× um passo de 15 min dura 250 ms e o doente não pode
// ficar várias horas simuladas na sala depois de o motor lhe ter dado alta.
function limiteToque() {
    return Math.min(TOQUE_TIMEOUT, Math.max(300, state.speed * 1.5));
}
const mapPatients = [];
let mapStaff = [];
let mapInit = false;
let mapRAF = null;
// Tamanho do mapa em px (as posições são em %): os pontos movem-se com transform, sem recalcular o layout
let mapW = 0;
let mapH = 0;
// Opção do sistema "reduzir movimento": pontos parados nos seus lugares, sem passadas nem deambulação
const mqMovimento = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduzMovimento = !!mqMovimento?.matches;
mqMovimento?.addEventListener?.('change', (e) => {
    reduzMovimento = e.matches;
});
// Sectores com painel de gestão (a entrada abre a triagem)
const ZONA_SECTOR = {
    entrada: 'triagem',
    triagem: 'triagem',
    reanima: 'reanima',
    laranja: 'laranja',
    amarelo: 'amarelo',
    verde: 'verde',
    mcdt: 'mcdt',
};
let zonaSelecionada = null;

function posicionar(el, x, y) {
    el.style.transform = `translate3d(${(x * mapW) / 100}px, ${(y * mapH) / 100}px, 0) translate(-50%, -50%)`;
}
function medirMapa() {
    const map = document.getElementById('ed-map');
    if (!map) return;
    if (!map.clientWidth) return; // escondido: mantém as medidas anteriores
    // Onde o mapa começa depende das fontes e do tamanho do texto: a altura (no CSS) parte da medida real
    const topo = `${Math.round(map.getBoundingClientRect().top + window.scrollY)}px`;
    if (map.style.getPropertyValue('--mapa-topo') !== topo) map.style.setProperty('--mapa-topo', topo);
    const planta = map.clientWidth < LARGURA_PLANTA_ESTREITA ? PLANTA_ESTREITA : PLANTA_LARGA;
    if (planta !== MAP_ZONES) {
        // Rodar o telemóvel ou mudar a janela: troca a planta e volta a colocar toda a gente
        MAP_ZONES = planta;
        map.classList.toggle('planta-estreita', planta === PLANTA_ESTREITA);
        map.replaceChildren();
        sincronizarMapa();
    }
    mapW = map.clientWidth;
    mapH = map.clientHeight;
}

function _rand(min, max) {
    return min + Math.random() * (max - min);
}
function pontoNaZona(z) {
    const padX = z.w * 0.14;
    return { x: _rand(z.x + padX, z.x + z.w - padX), y: _rand(z.y + z.h * 0.3 + 3, z.y + z.h - z.h * 0.16) };
}

// A planta vive na Urgência ao vivo: só se desenha e anima com esse separador aberto.
function mapaVisivel() {
    return !document.hidden && !!document.getElementById('tab-simulacao')?.classList.contains('active');
}

function criarSala(id) {
    const z = MAP_ZONES[id];
    const room = document.createElement('button');
    room.type = 'button';
    room.className = 'ed-room';
    if (ZONA_SECTOR[id] || id === 'pessoal') {
        room.addEventListener('click', () => selecionarZona(id));
        room.addEventListener('dragover', (e) => e.preventDefault());
        room.addEventListener('drop', (e) => {
            e.preventDefault();
            largarProfissional(id, e.dataTransfer.getData('text/plain'));
        });
    } else room.tabIndex = -1;
    room.id = `edroom-${id}`;
    room.style.left = `${z.x}%`;
    room.style.top = `${z.y}%`;
    room.style.width = `${z.w}%`;
    room.style.height = `${z.h}%`;
    room.innerHTML = `<span class="ed-room-label ed-room-label-${id}">${z.label}</span><span class="ed-room-count" id="edcount-${id}"></span><span class="ed-room-info" id="edinfo-${id}"></span>`;
    return room;
}

// Retira todos os marcadores (doentes e profissionais); a sincronização seguinte volta a criá-los.
function limparAtoresMapa() {
    mapPatients.length = 0;
    mapStaff = [];
    document.querySelectorAll('#ed-map .ed-agent').forEach((el) => {
        el.remove();
    });
}

// Garante as nove salas no DOM, uma de cada. Pode chamar-se sempre: se a planta estiver completa não faz nada.
function garantirPlanta() {
    const map = document.getElementById('ed-map');
    if (!map) return false;
    const ids = Object.keys(MAP_ZONES);
    const salas = map.querySelectorAll('.ed-room');
    if (salas.length !== ids.length || !ids.every((id) => document.getElementById(`edroom-${id}`))) {
        limparAtoresMapa();
        map.replaceChildren(...ids.map(criarSala));
        construirLegenda();
    }
    if (!mapInit) {
        if (window.ResizeObserver) new ResizeObserver(medirMapa).observe(map);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) inicializarMapa();
        });
        mapInit = true;
    }
    return true;
}

function inicializarMapa() {
    sincronizarMapa();
    renderizarPainelMapa();
}

// Depois de trocar o estado inteiro (carregar, novo jogo): larga os marcadores e a seleção do jogo anterior.
function reiniciarMapa() {
    limparAtoresMapa();
    zonaSelecionada = null;
    chavePainelMapa = '';
    inicializarMapa();
}

// O ciclo de animação para quando o separador ou a janela não estão visíveis; recomeça aqui
function retomarAnimacaoMapa() {
    if (!mapRAF) mapRAF = requestAnimationFrame(loopMapa);
}

function construirLegenda() {
    const leg = document.getElementById('ed-legend');
    if (!leg) return;
    const doentes = [
        ['reanima', 'Crítico (Reanimação)'],
        ['laranja', 'Muito urgente'],
        ['amarelo', 'Urgente'],
        ['verde', 'Pouco urgente'],
        ['entrada', 'Em admissão'],
        ['triagem', 'Em triagem'],
    ];
    const staff = Object.keys(COR_STAFF).map((r) => [r, NOME_ROLE[r]]);
    leg.innerHTML = `
        <div class="leg-group">
            <div class="leg-title">● Doentes (por prioridade)</div>
            ${doentes.map((d) => `<div class="leg-item"><span class="leg-dot leg-prioridade-${d[0]}" style="background:${COR_TRIAGEM[d[0]]}"></span>${d[1]}</div>`).join('')}
        </div>
        <div class="leg-group">
            <div class="leg-title">◆ Profissionais (por função)</div>
            ${staff.map((s) => `<div class="leg-item"><span class="leg-sq leg-prof-${s[0]}" style="background:${COR_STAFF[s[0]]}"></span>${s[1]}</div>`).join('')}
        </div>`;
}

// Feedback visual curto, sem alterar o estado do motor nem a sequência aleatória.
function animarFeedback(el, classe) {
    if (!el || reduzMovimento) return;
    el.classList.remove(classe);
    void el.offsetWidth;
    el.classList.add(classe);
    el.addEventListener(
        'animationend',
        (evento) => {
            if (evento.target === el) el.classList.remove(classe);
        },
        { once: true },
    );
}

function _spawnPatientDot(zoneId) {
    const map = document.getElementById('ed-map');
    const el = document.createElement('div');
    el.className = `ed-agent ed-patient ed-prioridade-${zoneId} ed-estado-${zoneId}`;
    el.setAttribute('aria-hidden', 'true');
    const start = pontoNaZona(MAP_ZONES['entrada']);
    const p = {
        el,
        zone: zoneId,
        x: start.x,
        y: start.y,
        sx: start.x,
        sy: start.y,
        tx: start.x,
        ty: start.y,
        t0: performance.now(),
        dur: 1,
        idleAte: 0,
        dead: false,
        pendente: false,
        destino: null,
        pendenteDesde: 0,
    };
    el.style.background = COR_TRIAGEM[zoneId] || '#94a3b8';
    posicionar(el, p.x, p.y);
    map.appendChild(el);
    animarFeedback(el, 'ed-feedback-chegada');
    mapPatients.push(p);
    return p;
}

// Marca um doente como "à espera de ser tocado" antes de transitar para outra zona.
function marcarPendente(p, destino) {
    if (reduzMovimento) {
        // Sem animação ninguém vai "tocar" no doente: transita logo
        p.pendente = true;
        p.destino = destino;
        libertarDoente(p);
        return;
    }
    p.pendente = true;
    p.destino = destino;
    p.pendenteDesde = performance.now();
    if (p.el) {
        p.el.classList.add('ed-estado-pendente');
        p.el.style.outline = '2px solid rgba(255,255,255,0.55)';
    }
}

// Executa a transição do doente (após toque de um profissional ou por limite de tempo).
function libertarDoente(p) {
    if (!p.pendente) return;
    const destino = p.destino;
    const origem = p.zone;
    p.pendente = false;
    p.destino = null;
    if (p.el) {
        p.el.style.outline = 'none';
        p.el.classList.remove('ed-estado-pendente');
    }
    if (destino === 'altas') {
        p.dead = true;
        // Já estabilizado ao sair de qualquer sala → segue para a alta a ritmo normal
        _setPatientZone(p, 'altas', VEL_D_CASUAL);
    } else {
        _setPatientZone(p, destino);
    }
}

function _setPatientZone(p, zoneId, vel) {
    p.zone = zoneId;
    const pt = pontoNaZona(MAP_ZONES[zoneId]);
    moverPara(p, pt.x, pt.y, vel != null ? vel : velDoenteZona(zoneId));
    if (p.el) {
        p.el.style.background = COR_TRIAGEM[zoneId] || '#94a3b8';
        p.el.classList.remove(
            'ed-prioridade-reanima',
            'ed-prioridade-laranja',
            'ed-prioridade-amarelo',
            'ed-prioridade-verde',
            'ed-prioridade-entrada',
            'ed-prioridade-triagem',
        );
        p.el.classList.add(`ed-prioridade-${zoneId}`);
        p.el.classList.remove(
            'ed-estado-entrada',
            'ed-estado-triagem',
            'ed-estado-reanima',
            'ed-estado-laranja',
            'ed-estado-amarelo',
            'ed-estado-verde',
            'ed-estado-mcdt',
            'ed-estado-altas',
        );
        p.el.classList.add(`ed-estado-${zoneId}`);
        animarFeedback(p.el, 'ed-feedback-transicao');
    }
    animarFeedback(document.getElementById(`edroom-${zoneId}`), 'ed-feedback-sala');
}

function sincronizarMapa() {
    if (!mapaVisivel()) return;
    medirMapa(); // antes de criar as salas: escolhe a planta para a largura do ecrã
    if (!garantirPlanta()) return;
    const map = document.getElementById('ed-map');
    retomarAnimacaoMapa();

    // ---- DOENTES ----
    const desired = {
        entrada: Math.min(state.flow.admissao, MAX_DOTS_ZONA),
        triagem: Math.min(state.flow.triagem, MAX_DOTS_ZONA),
        reanima: Math.min(state.rooms.reanima.current, MAX_DOTS_ZONA),
        laranja: Math.min(state.rooms.laranja.current, MAX_DOTS_ZONA),
        amarelo: Math.min(state.rooms.amarelo.current, MAX_DOTS_ZONA),
        verde: Math.min(state.rooms.verde.current, MAX_DOTS_ZONA),
    };
    const order = ['entrada', 'triagem', 'reanima', 'laranja', 'amarelo', 'verde'];
    const upstream = { triagem: 'entrada', reanima: 'triagem', laranja: 'triagem', amarelo: 'triagem', verde: 'triagem' };

    // Ocupação EFETIVA (um doente pendente já "conta" para o seu destino) vs. presença FÍSICA
    // (não pendente, na zona onde está). A separação garante que não há dupla contagem.
    const ocup = {};
    order.forEach((z) => (ocup[z] = 0));
    const fisicos = {};
    order.forEach((z) => (fisicos[z] = []));
    mapPatients.forEach((p) => {
        if (p.dead) return;
        const ef = p.pendente ? p.destino : p.zone;
        if (ocup[ef] !== undefined) ocup[ef]++;
        if (!p.pendente && fisicos[p.zone]) fisicos[p.zone].push(p);
    });

    // Preencher défices. A passagem triagem→sala fica PENDENTE (requer toque de um
    // profissional); entrada→triagem e a admissão inicial são imediatas.
    order.forEach((z) => {
        const want = desired[z] || 0;
        while (ocup[z] < want) {
            const up = upstream[z];
            if (up && ocup[up] > (desired[up] || 0) && fisicos[up].length) {
                const p = fisicos[up].pop();
                if (z === 'triagem')
                    _setPatientZone(p, z); // entrada→triagem: imediato
                else marcarPendente(p, z); // triagem→sala: aguarda toque
                ocup[up]--;
                ocup[z]++;
            } else {
                const p = _spawnPatientDot(z === 'entrada' ? 'entrada' : z);
                if (z !== 'entrada') _setPatientZone(p, z); // admissão inicial (mapa aberto a meio)
                ocup[z]++;
            }
        }
    });
    // Excedentes nas salas = altas: marcar como PENDENTE de saída (requer toque)
    order.forEach((z) => {
        const want = desired[z] || 0;
        while (ocup[z] > want && fisicos[z].length) {
            const p = fisicos[z].pop();
            marcarPendente(p, 'altas');
            ocup[z]--;
        }
    });

    // ---- PROFISSIONAIS ----
    // Só quem está de serviço anda no mapa; folgas e baixas contam na sala de pessoal
    const deServicoAgora = state.staff.filter((s) => deServico(s));
    const ids = deServicoAgora.map((s) => s.id);
    mapStaff = mapStaff.filter((m) => {
        if (!ids.includes(m.staffId)) {
            if (m.el) m.el.remove();
            return false;
        }
        return true;
    });
    deServicoAgora.forEach((s) => {
        let m = mapStaff.find((x) => x.staffId === s.id);
        const zoneId = s.assignedSector && MAP_ZONES[s.assignedSector] ? s.assignedSector : 'pessoal';
        if (!m) {
            const el = document.createElement('div');
            el.className = `ed-agent ed-staff ed-prof-${s.role}`;
            el.setAttribute('role', 'img');
            el.style.background = COR_STAFF[s.role] || '#fff';
            el.draggable = true;
            el.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', String(s.id)));
            const pt = pontoNaZona(MAP_ZONES[zoneId]);
            m = {
                staffId: s.id,
                el,
                sector: zoneId,
                zone: zoneId,
                x: pt.x,
                y: pt.y,
                sx: pt.x,
                sy: pt.y,
                tx: pt.x,
                ty: pt.y,
                t0: performance.now(),
                dur: 1,
                dwell: 0,
                chegouEm: 0,
                emPausa: false,
            };
            posicionar(el, pt.x, pt.y);
            map.appendChild(el);
            mapStaff.push(m);
        }
        // Fadiga, tarefeiro e dica atualizados a cada passo
        m.el.classList.toggle('ed-cansado', s.fatigue > OPERACAO.fadigaAviso && s.fatigue <= ESCALA.baixaLimiar);
        m.el.classList.toggle('ed-exausto', s.fatigue > ESCALA.baixaLimiar);
        m.el.classList.toggle('ed-tarefeiro', !!s.tarefeiro);
        m.el.title = `${s.name} (${NOME_ROLE[s.role] || s.role}) · fadiga ${Math.round(s.fatigue)}%${s.tarefeiro ? ' · tarefeiro' : ''} · arrasta para outra sala`;
        m.el.setAttribute('aria-label', m.el.title);
        // Só reposiciona quando o sector ATRIBUÍDO muda (não interfere com pausas/tratamentos)
        if (m.sector !== zoneId) {
            m.sector = zoneId;
            m.zone = zoneId;
            m.emPausa = false;
            const pt = pontoNaZona(MAP_ZONES[zoneId]);
            moverPara(m, pt.x, pt.y, velStaffSetor(zoneId));
            m.dwell = 400;
        }
    });

    // ---- CONTADORES NAS SALAS ----
    SALAS.forEach((id) => {
        const el = document.getElementById('edcount-' + id);
        const fora = state.rooms[id].current - MAX_DOTS_ZONA;
        if (el) el.title = fora > 0 ? `${fora} doente(s) sem marcador no mapa` : '';
        if (el) el.textContent = `${state.rooms[id].current}/${state.rooms[id].max}${fora > 0 ? ` (+${fora})` : ''}`;
    });
    // Planta: alertas e equipa de cada sector, a partir do motor (estadoOperacional)
    Object.keys(SECTORS).forEach((id) => {
        const op = estadoOperacional(id);
        const room = document.getElementById('edroom-' + id);
        if (room) {
            const selecionada = ZONA_SECTOR[zonaSelecionada] === id;
            const sala = state.rooms[id];
            const ocupacao = sala ? `${sala.current} de ${sala.max} lugares ocupados` : '';
            const filaMCDT = id === 'mcdt' ? `; ${state.mcdt.fila.length} exames em fila e ${state.mcdt.emCurso.length} em curso` : '';
            const alertas = op.alertas.map((a) => a.texto).join(', ') || 'sem alertas';
            room.classList.toggle('ed-overload', op.gravidade === 'grave');
            room.classList.toggle('ed-aviso', op.gravidade === 'aviso');
            room.classList.toggle('ed-selecionada', selecionada);
            room.setAttribute('aria-pressed', String(selecionada));
            room.setAttribute(
                'aria-label',
                `${SECTORS[id].nome}: ${ocupacao}; ${op.equipa.length} profissionais; fadiga média ${op.fadigaMedia} por cento; ${alertas}${filaMCDT}. Abrir painel.`,
            );
        }
        const info = document.getElementById('edinfo-' + id);
        if (info) {
            info.textContent = `${op.equipa.length} prof. · fadiga ${op.fadigaMedia}%${op.alertas.length ? ` · ${op.alertas.length} alerta(s)` : ''}`;
        }
    });
    const folgas = state.staff.filter((s) => estadoEscala(s) === 'folga').length;
    const baixas = state.staff.filter((s) => estadoEscala(s) === 'baixa').length;
    const elP = document.getElementById('edinfo-pessoal');
    if (elP) elP.textContent = `${folgas} de folga · ${baixas} de baixa`;
    renderizarPainelMapa();
    const elE = document.getElementById('edcount-entrada');
    if (elE) elE.textContent = state.flow.admissao || '';
    const elT = document.getElementById('edcount-triagem');
    if (elT) elT.textContent = state.flow.triagem || '';
    const elM = document.getElementById('edcount-mcdt');
    if (elM) {
        elM.textContent = state.mcdt.fila.length ? `${state.mcdt.fila.length} em fila` : '';
        elM.title = 'Exames à espera de técnico';
    }
    const elA = document.getElementById('edcount-altas');
    if (elA) elA.textContent = state.turno.altas || '';
}

// Inicia um troço (leg) temporizado da posição atual até (tx,ty). A duração deriva
// da distância e de uma velocidade de referência (em % por segundo) → velocidade constante.
function _leg(a, tx, ty, velRef) {
    a.sx = a.x;
    a.sy = a.y;
    a.tx = tx;
    a.ty = ty;
    a.t0 = performance.now();
    a.vel = velRef;
    const dist = Math.hypot(tx - a.x, ty - a.y);
    a.legLen = dist || 0.0001;
    a.dur = reduzMovimento ? 0 : Math.max(250, (dist / velRef) * 1000);
    a.idleAte = 0;
}

// Movimento direto (limpa qualquer rota pendente) — usado para derivas dentro da mesma sala.
function irPara(a, tx, ty, velRef) {
    a.wps = null;
    _leg(a, tx, ty, velRef);
}

// Inicia uma rota (lista de pontos de passagem; o último é o destino final).
function iniciarRota(a, pts, velRef) {
    a.wps = pts.slice(1);
    _leg(a, pts[0].x, pts[0].y, velRef);
}

// Calcula pontos de passagem que contornam o bloco central de salas (x≈37–66, y≈3–89),
// usando corredores laterais (x=35 / x=67.7) e um corredor inferior (y=94).
function rotaWaypoints(fx, fy, tx, ty) {
    if (MAP_ZONES === PLANTA_ESTREITA) {
        // Duas colunas: tudo passa pelo corredor central, exceto dentro da mesma sala
        if (fx < 50 === tx < 50 && Math.abs(fy - ty) < 17) return [];
        return [
            { x: 50, y: fy },
            { x: 50, y: ty },
        ];
    }
    const L = 35,
        R = 67.7,
        B = 94;
    const banda = (x) => (x < 36 ? 'L' : x <= 66.5 ? 'M' : 'R');
    const bF = banda(fx),
        bT = banda(tx);
    if (bF === bT) {
        // Mesma coluna: só é preciso desviar se forem duas salas centrais diferentes
        if (bF === 'M' && Math.abs(fy - ty) > 8)
            return [
                { x: R, y: fy },
                { x: R, y: ty },
            ];
        return [];
    }
    // Travessia esquerda <-> direita: contornar por baixo (corredor inferior)
    if ((bF === 'L' && bT === 'R') || (bF === 'R' && bT === 'L')) {
        const cxF = bF === 'L' ? L : R;
        const cxT = bT === 'L' ? L : R;
        return [
            { x: cxF, y: fy },
            { x: cxF, y: B },
            { x: cxT, y: B },
            { x: cxT, y: ty },
        ];
    }
    // L<->M ou M<->R: usar o corredor lateral partilhado
    const cx = bF === 'L' || bT === 'L' ? L : R;
    return [
        { x: cx, y: fy },
        { x: cx, y: ty },
    ];
}

// Desloca um ator até (tx,ty) contornando as salas quando necessário.
function moverPara(a, tx, ty, velRef) {
    const pts = rotaWaypoints(a.x, a.y, tx, ty);
    pts.push({ x: tx, y: ty });
    iniciarRota(a, pts, velRef);
}

// Atualiza a posição de um ator em função do tempo real decorrido, a velocidade
// constante (linear), com uma pequena oscilação lateral que simula os passos.
function atualizarAgente(a, ts) {
    let p = a.dur > 0 ? (ts - a.t0) / a.dur : 1;
    if (p > 1) p = 1;
    a.x = a.sx + (a.tx - a.sx) * p; // interpolação linear → velocidade constante
    a.y = a.sy + (a.ty - a.sy) * p;
    if (p < 1 && a.legLen > 0.01) {
        const percorrido = p * a.legLen;
        a.ox = 0; // sem oscilação lateral
        a.oy = Math.sin((percorrido / PASSO_LEN) * Math.PI) * PASSO_AMP; // apenas cima-e-baixo
    } else {
        a.ox = 0;
        a.oy = 0;
    }
    return p >= 1;
}

// Deambulação: depois de chegar, espera um intervalo e desloca-se suavemente para perto.
function deambular(a, ts, vel, raio, minEspera, maxEspera) {
    if (!a.idleAte) {
        a.idleAte = ts + _rand(minEspera, maxEspera);
        return;
    }
    if (ts >= a.idleAte) {
        const pt = pontoNaZonaPerto(a.zone, a.x, a.y, raio);
        irPara(a, pt.x, pt.y, vel);
    }
}

// Destino de deriva perto da posição atual, dentro dos limites da zona
function pontoNaZonaPerto(zoneId, x, y, r) {
    const z = MAP_ZONES[zoneId];
    const padX = z.w * 0.14;
    const nx = Math.max(z.x + padX, Math.min(z.x + z.w - padX, x + _rand(-r, r)));
    const ny = Math.max(z.y + z.h * 0.3 + 3, Math.min(z.y + z.h - z.h * 0.16, y + _rand(-r, r)));
    return { x: nx, y: ny };
}

function loopMapa(ts) {
    if (ts == null) ts = performance.now();
    if (!mapaVisivel()) {
        mapRAF = null; // para; inicializarMapa() ou o regresso à janela recomeçam
        return;
    }
    if (!state.pausado) {
        for (let i = mapPatients.length - 1; i >= 0; i--) {
            const p = mapPatients[i];
            // Limite de segurança: se ninguém o tocar a tempo, transita na mesma
            if (p.pendente && ts - p.pendenteDesde > limiteToque()) libertarDoente(p);
            const legDone = atualizarAgente(p, ts);
            if (p.el) posicionar(p.el, p.x + (p.ox || 0), p.y + (p.oy || 0));
            if (!legDone) continue;
            if (p.wps && p.wps.length) {
                const nx = p.wps.shift();
                _leg(p, nx.x, nx.y, p.vel || VEL_DOENTE);
                continue;
            }
            // Chegou ao destino final da rota
            if (p.dead) {
                if (p.el) p.el.remove();
                mapPatients.splice(i, 1);
            } else if (state.shiftRunning && !reduzMovimento) {
                deambular(p, ts, velDoenteZona(p.zone), 2.5, 900, 2600);
            }
        }
        mapStaff.forEach((m) => {
            const legDone = atualizarAgente(m, ts);
            if (m.el) posicionar(m.el, m.x + (m.ox || 0), m.y + (m.oy || 0));
            // Deteção de toque: liberta doentes pendentes da mesma zona que estejam ao alcance
            if (!m.emPausa) {
                for (const p of mapPatients) {
                    if (p.pendente && p.zone === m.zone && Math.hypot(p.x - m.x, p.y - m.y) < TOQUE_RAIO) {
                        animarFeedback(m.el, 'ed-feedback-intervencao');
                        animarFeedback(p.el, 'ed-feedback-tratamento');
                        libertarDoente(p);
                    }
                }
            }
            if (!legDone) {
                m.chegouEm = 0;
                return;
            } // ainda em movimento
            if (m.wps && m.wps.length) {
                const nx = m.wps.shift();
                _leg(m, nx.x, nx.y, m.vel || VEL_STAFF);
                m.chegouEm = 0;
                return;
            }
            if (state.shiftRunning && !reduzMovimento) {
                if (!m.chegouEm) m.chegouEm = ts; // marca a chegada ao destino final
                if (ts - m.chegouEm >= (m.dwell || 0)) acaoStaff(m, ts);
            }
        });
    }
    mapRAF = requestAnimationFrame(loopMapa);
}

// Decide o próximo movimento de um profissional: tratar um paciente da sua sala,
// fazer uma pausa na sala de pessoal (sala vazia) ou deambular no sector.
function acaoStaff(m, ts) {
    // Em pausa na sala de pessoal
    if (m.emPausa) {
        if (ts >= m.breakAte) {
            // fim da pausa → regressa ao sector
            m.emPausa = false;
            m.podePausaEm = ts + _rand(12000, 22000); // período de espera antes de nova pausa
            m.zone = m.sector;
            const pt = pontoNaZona(MAP_ZONES[m.sector] || MAP_ZONES.pessoal);
            moverPara(m, pt.x, pt.y, velStaffSetor(m.sector));
            m.dwell = 400;
        } else {
            // descansa: pequena deriva na sala de pessoal
            const pt = pontoNaZonaPerto('pessoal', m.x, m.y, 3);
            moverPara(m, pt.x, pt.y, VEL_S_CASUAL);
            m.dwell = _rand(1200, 2200);
        }
        return;
    }

    const zoneId = m.sector;
    const naSala = MAP_ZONES[zoneId] ? mapPatients.filter((p) => !p.dead && p.zone === zoneId) : [];
    // Prioriza os doentes pendentes (à espera de toque para transitar)
    const pendentes = naSala.filter((p) => p.pendente);
    const alvos = pendentes.length ? pendentes : naSala;

    if (alvos.length) {
        const alvo = alvos[Math.floor(Math.random() * alvos.length)];
        const off = 1.0;
        m.zone = zoneId;
        moverPara(m, alvo.x + _rand(-off, off), alvo.y + _rand(-off, off), velStaffSetor(zoneId));
        m.dwell = _rand(500, 1100);
    } else {
        // Sala vazia → maioritariamente fica no posto; pausa curta e rara
        const podePausa = ts >= (m.podePausaEm || 0);
        const propPausa = zoneId === 'mcdt' ? 0.3 : 0.12;
        if (podePausa && Math.random() < propPausa) {
            m.emPausa = true;
            m.zone = 'pessoal';
            m.breakAte = ts + _rand(2000, 4000);
            const pt = pontoNaZona(MAP_ZONES.pessoal);
            moverPara(m, pt.x, pt.y, VEL_S_CASUAL);
            m.dwell = 400;
        } else {
            // permanece no sector (deriva no posto)
            const pt = pontoNaZonaPerto(zoneId, m.x, m.y, 3);
            moverPara(m, pt.x, pt.y, velStaffSetor(zoneId));
            m.dwell = _rand(900, 1800);
        }
    }
}

// --- PLANTA: PAINEL DE GESTÃO DO SECTOR SELECIONADO (ações reais de gestao.js) ---
function selecionarZona(zoneId) {
    mudarVistaUrgencia('mapa');
    zonaSelecionada = zoneId;
    chavePainelMapa = '';
    sincronizarMapa();
    renderizarPainelMapa();
    document.getElementById('ed-painel')?.focus();
}

function fecharPainelMapa() {
    const sala = document.getElementById(`edroom-${zonaSelecionada}`);
    zonaSelecionada = null;
    sincronizarMapa();
    renderizarPainelMapa();
    sala?.focus({ preventScroll: true });
}

// Arrastar um profissional para uma sala = alocação, com as regras de adicionarAlocacao()
function largarProfissional(zoneId, staffId) {
    const sectorId = ZONA_SECTOR[zoneId];
    if (!staffId) return;
    if (!sectorId) {
        removerAlocacao(staffId); // largado na sala de pessoal: fica sem sector
        return;
    }
    adicionarAlocacao(sectorId, staffId);
    zonaSelecionada = zoneId;
    chavePainelMapa = '';
}

let chavePainelMapa = '';
function renderizarPainelMapa() {
    const painel = document.getElementById('ed-painel');
    if (!painel) return;
    const estado = document.getElementById('ed-painel-estado');
    const acoes = document.getElementById('ed-painel-acoes');
    painel.classList.toggle('com-sala', !!zonaSelecionada);
    if (!zonaSelecionada) {
        estado.innerHTML =
            '<p class="ed-painel-vazio">Escolhe uma sala do mapa para ver o estado e gerir a equipa. Com rato, também podes arrastar um profissional para outra sala.</p>';
        acoes.innerHTML = '';
        chavePainelMapa = '';
        return;
    }
    if (zonaSelecionada === 'pessoal') {
        const fora = state.staff.filter((s) => !deServico(s) || !s.assignedSector);
        estado.innerHTML = `<h3>Sala de pessoal</h3>${
            fora.length
                ? `<ul>${fora.map((s) => `<li>${s.name} · ${{ folga: 'folga', baixa: `baixa (${s.baixaTurnos} t.)` }[estadoEscala(s)] || 'sem sector'} · fadiga ${Math.round(s.fatigue)}%</li>`).join('')}</ul>`
                : '<p class="ed-painel-vazio">Toda a equipa de serviço está alocada.</p>'
        }`;
        acoes.innerHTML = `<button class="btn-secondary" onclick="switchTab('lideranca')">Abrir a escala</button>`;
        return;
    }
    const sectorId = ZONA_SECTOR[zonaSelecionada];
    const sec = SECTORS[sectorId];
    const op = estadoOperacional(sectorId);
    const fmt = (t) => (t === null ? '—' : `${t} min`);
    const resultadosSala = state.mcdt.resultados[sectorId];
    const resumoResultados = resultadosSala
        ? `<div class="ed-painel-mcdt"><strong>Resultados MCDT disponíveis</strong><p>Análises: ${resultadosSala.laboratorio} · Imagiologia: ${resultadosSala.imagem}</p>${resultadosSala.laboratorio + resultadosSala.imagem > 0 ? '<small>Os resultados são aplicados automaticamente nos próximos atendimentos desta sala.</small>' : '<small>Sem resultados pendentes nesta sala.</small>'}</div>`
        : '';
    const resumoMCDT =
        sectorId === 'mcdt'
            ? `<div class="ed-painel-mcdt"><strong>Resultados disponíveis no serviço</strong><ul>${SALAS.map((sala) => `<li>${NOME_SALA[sala]}: análises ${state.mcdt.resultados[sala].laboratorio} · imagiologia ${state.mcdt.resultados[sala].imagem}</li>`).join('')}</ul><small>Os resultados são consumidos automaticamente no atendimento da respectiva sala.</small></div>`
            : resumoResultados;
    estado.innerHTML = `<h3>${sec.nome}</h3>
        <div class="ed-painel-num">${op.max ? `${op.atual}/${op.max} doentes${op.esperaCama ? ` (${op.esperaCama} à espera de cama)` : ''} · ` : sectorId === 'triagem' ? `${op.atual} à espera · ` : ''}ritmo ${op.ritmo.toFixed(1)}${op.meta ? ` · tempo ${fmt(op.tempo)} (meta ${op.meta} min)` : ''}${sectorId === 'mcdt' ? ` · fator MCDT ${fatorMCDT().toFixed(2)}× · fila ${state.mcdt.fila.length} · em curso ${state.mcdt.emCurso.length} · resultados disponíveis ${Object.values(state.mcdt.resultados).reduce((a, r) => a + r.laboratorio + r.imagem, 0)}` : INTERNAMENTO.salas.includes(sectorId) ? ` · diagnóstico (MCDT) ${fatorMCDT().toFixed(2)}×` : ''}</div>
        <ul class="ed-painel-equipa">${op.equipa.map((p) => `<li>${p.name}${p.tarefeiro ? ' (tarefeiro)' : ''} · fadiga ${Math.round(p.fatigue)}%</li>`).join('') || '<li>Sem equipa</li>'}</ul>
        <ul class="ed-painel-alertas">${op.alertas.map((a) => `<li class="${a.gravidade === 'grave' ? 'alert-grave' : ''}">${a.texto}</li>`).join('') || '<li class="alert-ok">Sem alertas</li>'}</ul>
        ${resumoMCDT}`;

    // Os controlos só se redesenham quando mudam, para não fechar uma lista aberta a meio do turno
    const elegiveis = state.staff.filter((s) => s.role === sec.papelReq && !s.assignedSector && s.escala !== 'baixa');
    const candidatosAcao = state.staff.filter(
        (s) => s.role === sec.papelReq && s.assignedSector !== sectorId && s.escala !== 'baixa' && deServico(s),
    );
    const livres = state.equipment.filter((e) => !e.sector && EQUIP_CATALOG[e.tipo].sectores.includes(sectorId));
    // Triagem com fila e sem ninguém que a reforce: a saída que resta durante o turno
    const desvio = sectorId === 'triagem' && op.gravidade && !sugestaoReforco('triagem') ? vizinhoParaDesvio() : null;
    const chave = JSON.stringify([
        sectorId,
        desvio?.id,
        op.equipa.map((p) => p.id),
        elegiveis.map((p) => p.id),
        candidatosAcao.map((p) => [p.id, p.assignedSector]),
        equipDoSector(sectorId).map((e) => [e.id, e.avariado]),
        livres.map((e) => e.id),
        Object.keys(OBRAS).map((id) => [state.upgrades[id], state.budget >= OBRAS[id].custo]),
    ]);
    if (chave === chavePainelMapa) return;
    chavePainelMapa = chave;
    // A lotação conta por hora: alocarNoSector (js/escalas.js) encaixa a escala nas horas com lugar
    let html = desvio
        ? `<button class="btn-success" onclick="desviarAmbulanciasUI('${desvio.id}')">🚑 Desviar ambulâncias para ${nomeVizinho(desvio.id)} (−${Math.round((1 - REDE.desvio.afluencia) * 100)}% de doentes, ${REDE.desvio.minutos / 60} h)</button>`
        : '';
    html += op.equipa.map((p) => `<button class="btn-secondary" onclick="removerAlocacao(${p.id})">Retirar ${p.name}</button>`).join('');
    if (candidatosAcao.length) {
        html += `<div class="ed-acao-rapida"><strong>Acção rápida</strong>${candidatosAcao.map((p) => `<button class="btn-success" onclick="moverProfissionalParaSector(${p.id}, '${sectorId}')">${p.assignedSector ? 'Mover' : 'Colocar'} ${p.name} (${NOME_ROLE[p.role]})</button>`).join('')}</div>`;
    }
    if (elegiveis.length) {
        html += `<label class="ed-painel-campo">Adicionar ${NOME_ROLE[sec.papelReq].toLowerCase()}<select onchange="adicionarAlocacao('${sectorId}', this.value)"><option value="">Escolher…</option>${elegiveis.map((p) => `<option value="${p.id}">${p.name} · exp ${p.exp}% · fadiga ${Math.round(p.fatigue)}%</option>`).join('')}</select></label>`;
    } else if (!candidatosAcao.length) html += `<p class="ed-painel-vazio">Ninguém livre com este perfil. Contrata entre turnos.</p>`;
    html += equipDoSector(sectorId)
        .map(
            (e) =>
                `<button class="btn-secondary" onclick="alocarEquipamento(${e.id}, null)">Devolver ${nomeEquipamento(e)}${e.avariado ? ' (avariado)' : ''}</button>`,
        )
        .join('');
    if (livres.length) {
        html += `<label class="ed-painel-campo">Alocar equipamento<select onchange="alocarEquipamento(parseInt(this.value, 10), '${sectorId}')"><option value="">Escolher…</option>${livres.map((e) => `<option value="${e.id}">${nomeEquipamento(e)}${e.avariado ? ' (avariado)' : ''}</option>`).join('')}</select></label>`;
    }
    // Obras: as de diagnóstico no MCDT; a UICD (vagas de internamento) nas salas com doentes à espera de cama
    const obrasAqui = Object.entries(OBRAS).filter(([, o]) =>
        sectorId === 'mcdt' ? o.mcdt > 0 : INTERNAMENTO.salas.includes(sectorId) && o.vagas > 0,
    );
    if (obrasAqui.length) {
        html += obrasAqui
            .map(([id, o]) =>
                state.upgrades[id]
                    ? `<p class="ed-painel-vazio">${o.nome}: feita (${o.mcdt ? `+${o.mcdt} no fator MCDT` : `+${o.vagas} camas de internamento por hora`})</p>`
                    : `<button class="btn-success" onclick="fazerObraMapa('${id}')" ${state.budget < o.custo ? 'disabled' : ''}>Obra: ${o.nome} · €${o.custo.toLocaleString('pt-PT')}<br><small>${o.desc}</small></button>`,
            )
            .join('');
    }
    acoes.innerHTML = html;
}

function moverProfissionalParaSector(staffId, sectorId) {
    const resultado = alocarNoSector(staffId, sectorId);
    if (!resultado.ok) {
        const motivos = {
            invalido: 'Profissional ou sector inválido.',
            papel: 'O profissional não tem o perfil necessário.',
            baixa: 'O profissional está de baixa.',
            lotacao: 'A escala não permite esta transferência durante o turno.',
        };
        mostrarToast(`⚠️ ${motivos[resultado.motivo] || 'Não foi possível efectuar a transferência.'}`);
        return false;
    }
    const profissional = state.staff.find((p) => p.id === staffId);
    logConsole(
        `👥 ${profissional.name} ${resultado.reencaixado ? 'foi reencaixado na escala e' : 'foi'} colocado em ${SECTORS[sectorId].nome}.`,
        'success',
    );
    mostrarToast(`👥 ${profissional.name} colocado em ${SECTORS[sectorId].nome}.`);
    chavePainelMapa = '';
    atualizarUI();
    return true;
}

function fazerObraMapa(id) {
    if (comprarObra(id)) {
        mostrarToast(`🏗️ ${OBRAS[id].nome} concluída`);
        chavePainelMapa = '';
        atualizarUI();
    } else mostrarToast('⚠️ Saldo insuficiente para a obra.');
}
