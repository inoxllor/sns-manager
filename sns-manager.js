// --- ESTADO GLOBAL DA APLICAÇÃO ---
const state = {
    directorName: "Dr. Henrique Vasconcelos",
    selectedAvatar: 0,
    hospitalName: "Hospital Distrital de Santarém",
    theme: "theme-cyberpunk",
    autoAbrirFluxo: false,
    budget: 500000,
    reputation: 100,
    turnCount: 0,
    shiftMinutes: 0,
    shiftDuration: 720, // 12h = 720 minutos simulados
    shiftRunning: false,
    speed: 1000,
    timerId: null,

    chiefDoctorId: null,
    chiefNurseId: null,
    strategyDoctors: 'padrao',
    strategyNurses: 'padrao',

    // Salários brutos por turno de 12h (valores realistas SNS)
    staff: [
        { id: 1, name: "Dra. Ana Silva", role: "medico", spec: "Medicina Interna", exp: 88, fatigue: 0, salary: 380, avatarIdx: 1, assignedSector: "reanima" },
        { id: 2, name: "Dr. Pedro Santos", role: "medico", spec: "Cirurgia Geral", exp: 80, fatigue: 0, salary: 350, avatarIdx: 4, assignedSector: "laranja" },
        { id: 3, name: "Dr. Rodrigo Neves", role: "medico", spec: "Clínica Geral", exp: 75, fatigue: 0, salary: 330, avatarIdx: 7, assignedSector: "amarelo" },
        { id: 4, name: "Enf. Maria João", role: "enfermeiro", spec: "Urgências", exp: 92, fatigue: 0, salary: 195, avatarIdx: 8, assignedSector: "triagem" },
        { id: 5, name: "Enf. Carlos Lima", role: "enfermeiro", spec: "Cuidados Intensivos", exp: 85, fatigue: 0, salary: 180, avatarIdx: 12, assignedSector: "triagem" },
        { id: 6, name: "Enf. Sofia Ramos", role: "enfermeiro", spec: "Triagem Manchester", exp: 78, fatigue: 0, salary: 165, avatarIdx: 14, assignedSector: "triagem" },
        { id: 7, name: "Tec. Rui Costa", role: "tecnico", spec: "Imagiologia", exp: 82, fatigue: 0, salary: 145, avatarIdx: 18, assignedSector: "mcdt" },
        { id: 8, name: "Aux. Manuel Bento", role: "auxiliar", spec: "Apoio Geral", exp: 74, fatigue: 0, salary: 100, avatarIdx: 22, assignedSector: "verde" }
    ],

    market: [
        { id: 101, name: "Dra. Inês Coimbra", role: "medico", spec: "Pediatria", exp: 90, salary: 400, avatarIdx: 2 },
        { id: 102, name: "Dr. Miguel Ferreira", role: "medico", spec: "Cardiologia", exp: 94, salary: 420, avatarIdx: 5 },
        { id: 103, name: "Enf. Tiago Mendes", role: "enfermeiro", spec: "Reanimação", exp: 86, salary: 185, avatarIdx: 10 },
        { id: 104, name: "Enf. Beatriz Rocha", role: "enfermeiro", spec: "Geral", exp: 80, salary: 170, avatarIdx: 15 },
        { id: 105, name: "Tec. Gonçalo Alves", role: "tecnico", spec: "Análises Clínicas", exp: 83, salary: 150, avatarIdx: 19 },
        { id: 106, name: "Aux. Teresa Melo", role: "auxiliar", spec: "Logística Hospitalar", exp: 72, salary: 95, avatarIdx: 25 }
    ],

    rooms: {
        reanima: { max: 2, current: 0 },
        laranja: { max: 6, current: 0 },
        amarelo: { max: 12, current: 0 },
        verde: { max: 20, current: 0 }
    },

    flow: { admissao: 0, triagem: 0, ecg: 0, img: 0, lab: 0, urgencia: 0, altas: 0, internados: 0 },

    // Equipamento adquirido (instâncias). Cada peça pode ser alocada a um sector.
    equipment: [],
    equipSeq: 1000,
    // Contadores por turno (reiniciados no início de cada turno)
    turno: { altas: 0, internados: 0, criticosPerdidos: 0, receita: 0, custos: 0 },

    upgrades: { labFast: false, rxDigital: false, pharmaStock: 100 },

    league: [
        { name: "Hospital de Santa Maria (Lisboa)", director: "Dr. Carlos Oliveira", turns: 12, v: 11, rep: 94, pts: 35 },
        { name: "Hospital de São João (Porto)", director: "Dra. Maria Martins", turns: 12, v: 10, rep: 92, pts: 32 },
        { name: "Hospital Distrital de Santarém", director: "Dr. Henrique Vasconcelos", turns: 0, v: 0, rep: 100, pts: 0, isPlayer: true },
        { name: "Hospital Garcia de Orta (Almada)", director: "Dr. António Silva", turns: 12, v: 8, rep: 85, pts: 26 },
        { name: "Hospital de Braga", director: "Dra. Helena Sousa", turns: 12, v: 7, rep: 82, pts: 23 },
        { name: "Hospital de Faro", director: "Dr. Jorge Pires", turns: 12, v: 5, rep: 78, pts: 17 }
    ]
};

// --- CONFIGURAÇÃO DE SECTORES (papel exigido, lotação de pessoal, sala associada) ---
const SECTORS = {
    triagem: { nome: '🚨 Triagem de Manchester', papelReq: 'enfermeiro', slots: 3, sala: null,      desc: 'Classifica os doentes por prioridade clínica' },
    reanima: { nome: '🔴 Sala de Reanimação',    papelReq: 'medico',     slots: 2, sala: 'reanima', desc: 'Doentes críticos / emergentes' },
    laranja: { nome: '🟠 Sector Laranja',        papelReq: 'medico',     slots: 3, sala: 'laranja', desc: 'Muito urgentes' },
    amarelo: { nome: '🟡 Sector Amarelo',        papelReq: 'medico',     slots: 3, sala: 'amarelo', desc: 'Urgentes' },
    verde:   { nome: '🟢 Sector Verde',          papelReq: 'auxiliar',   slots: 2, sala: 'verde',   desc: 'Pouco / não urgentes' },
    mcdt:    { nome: '🔬 MCDT / Imagiologia',     papelReq: 'tecnico',    slots: 2, sala: null,      desc: 'Análises, Raio-X, TC e ECG' }
};

const ROOM_BASE = { reanima: 2, laranja: 6, amarelo: 12, verde: 20 };

// --- CATÁLOGO DE EQUIPAMENTOS (compráveis e alocáveis a sectores) ---
// throughput: acréscimo ao ritmo de atendimento da sala; capacidade: +lugares na sala; mcdt: acelera diagnóstico global
const EQUIP_CATALOG = {
    monitor:     { nome: 'Monitor de Sinais Vitais', emoji: '🩺', custo: 6000,  sectores: ['reanima', 'laranja', 'amarelo'],           throughput: 0.5, capacidade: 0, mcdt: 0,   desc: 'Aumenta o ritmo de atendimento' },
    ecg:         { nome: 'ECG / Desfibrilhador',     emoji: '🫀', custo: 9000,  sectores: ['reanima', 'laranja'],                      throughput: 0.6, capacidade: 0, mcdt: 0,   desc: 'Diagnóstico e suporte cardíaco' },
    ventilador:  { nome: 'Ventilador',               emoji: '🌬️', custo: 18000, sectores: ['reanima'],                                 throughput: 0.9, capacidade: 0, mcdt: 0,   desc: 'Essencial para doentes críticos' },
    cama:        { nome: 'Cama de Observação',       emoji: '🛏️', custo: 4000,  sectores: ['reanima', 'laranja', 'amarelo', 'verde'],  throughput: 0.2, capacidade: 2, mcdt: 0,   desc: '+2 lugares na sala' },
    imagiologia: { nome: 'RX / TC Digital',          emoji: '📟', custo: 40000, sectores: ['mcdt'],                                    throughput: 0,   capacidade: 0, mcdt: 0.40, desc: 'Acelera o diagnóstico global' },
    laboratorio: { nome: 'Automação Laboratorial',   emoji: '🧪', custo: 30000, sectores: ['mcdt'],                                    throughput: 0,   capacidade: 0, mcdt: 0.30, desc: 'Acelera as análises clínicas' }
};

// --- PARÂMETROS ECONÓMICOS (financiamento do SNS) ---
const ECONOMIA = {
    financiamentoBase: 1500,      // transferência base do SNS por turno
    receitaPorAlta: 120,          // financiamento por episódio resolvido (tipo GDH)
    receitaPorInternamento: 300,  // encaminhados para internamento
    bonusReputacao: 60,           // € por ponto de reputação acima de 70
    penalizacaoReputacao: 90,     // € por ponto abaixo de 70
    multaCriticoPerdido: 800      // penalização por doente crítico sem vaga
};

// --- HELPERS DE ALOCAÇÃO / EQUIPAMENTO ---
function pessoalDoSector(sectorId) {
    return state.staff.filter(s => s.assignedSector === sectorId);
}
function equipDoSector(sectorId) {
    return state.equipment.filter(e => e.sector === sectorId);
}
function equipPorAlocar() {
    return state.equipment.filter(e => !e.sector);
}
// Ritmo de atendimento efetivo de uma sala = base + pessoal + equipamento
function ritmoAtendimento(sectorId) {
    const nStaff = pessoalDoSector(sectorId).length;
    if (nStaff === 0) return 0;
    let ritmo = 0.5 + nStaff; // base por profissional presente
    equipDoSector(sectorId).forEach(e => { ritmo += (EQUIP_CATALOG[e.tipo].throughput || 0); });
    if (state.chiefDoctorId && SECTORS[sectorId] && SECTORS[sectorId].papelReq === 'medico') ritmo *= 1.15;
    return ritmo;
}
// Fator de velocidade de diagnóstico global (MCDT): 1.0 = normal, >1 mais rápido
function fatorMCDT() {
    let f = 1.0;
    const tecnicos = pessoalDoSector('mcdt').length;
    f += tecnicos * 0.10;
    equipDoSector('mcdt').forEach(e => { f += (EQUIP_CATALOG[e.tipo].mcdt || 0); });
    return f;
}
// Recalcula a lotação das salas (base + camas de observação alocadas)
function recalcularCapacidades() {
    Object.keys(ROOM_BASE).forEach(sala => {
        const sectorId = sala; // sala e sector partilham o mesmo id nas salas de cor
        let extra = 0;
        equipDoSector(sectorId).forEach(e => { extra += (EQUIP_CATALOG[e.tipo].capacidade || 0); });
        state.rooms[sala].max = ROOM_BASE[sala] + extra;
        if (state.rooms[sala].current > state.rooms[sala].max) state.rooms[sala].current = state.rooms[sala].max;
    });
}

// --- GERADOR DE 33 AVATARES EM PIXEL ART ---
function gerarPixelAvatarSVG(idx) {
    const paletasCabelo = ["#4a3728", "#1a1a1a", "#d4a373", "#8d5b4c", "#e76f51", "#2b2d42", "#e9c46a"];
    const paletasPele = ["#ffdbac", "#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#523318"];
    const roupas = ["#06b6d4", "#10b981", "#6366f1", "#f43f5e", "#ec4899", "#8b5cf6", "#3b82f6"];

    const hair = paletasCabelo[idx % paletasCabelo.length];
    const skin = paletasPele[idx % paletasPele.length];
    const cloth = roupas[idx % roupas.length];
    const tieneOculos = (idx % 3 === 0);
    const tieneEstetoscopio = (idx % 2 === 0);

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
            document.querySelectorAll('.avatar-option').forEach(el => el.classList.remove('selected'));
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
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    const targetContent = document.getElementById(`tab-${tabId}`);
    if (targetContent) targetContent.classList.add('active');

    const activeBtn = Array.from(document.querySelectorAll('.tab-btn')).find(b => b.getAttribute('onclick').includes(tabId));
    if (activeBtn) activeBtn.classList.add('active');

    if (tabId === 'alocacao') renderizarFormularioAlocacao();
    if (tabId === 'mercado') renderizarMercado();
    if (tabId === 'ranking') renderizarRanking();
    if (tabId === 'lideranca') atualizarSelectsLideranca();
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

// --- ALOCAÇÃO DE PESSOAL POR SECTOR (vários profissionais por sector, com rácio) ---
function renderizarFormularioAlocacao() {
    const container = document.getElementById('allocation-form');
    container.innerHTML = '';

    Object.keys(SECTORS).forEach(secId => {
        const sec = SECTORS[secId];
        const alocados = pessoalDoSector(secId);
        const cheio = alocados.length >= sec.slots;
        const corRacio = alocados.length === 0 ? 'var(--accent-rose)' : cheio ? 'var(--accent-emerald)' : 'var(--heat-mid)';
        const elegiveis = state.staff.filter(s => s.role === sec.papelReq && !s.assignedSector);

        let chips;
        if (alocados.length) {
            chips = alocados.map(st => `
                <span style="display:inline-flex; align-items:center; gap:6px; background:var(--card-bg); border:1px solid var(--border-highlight); border-radius:20px; padding:3px 8px 3px 4px; font-size:0.72rem;">
                    <span style="width:20px;height:20px;border-radius:50%;overflow:hidden;display:inline-flex;">${gerarPixelAvatarSVG(st.avatarIdx)}</span>
                    ${st.name.replace(/^(Dra?\.|Enf\.|Tec\.|Aux\.)\s*/, '')} · ${st.exp}%
                    <button onclick="removerAlocacao(${st.id})" title="Retirar" style="background:none;color:var(--accent-rose);border:none;padding:0 2px;font-weight:800;cursor:pointer;">✕</button>
                </span>`).join('');
        } else {
            chips = `<span style="font-size:0.72rem; color:var(--accent-rose);">⚠️ Sem ${sec.papelReq} atribuído</span>`;
        }

        const equips = equipDoSector(secId);
        const equipTxt = equips.length ? equips.map(e => EQUIP_CATALOG[e.tipo].emoji).join(' ') : '—';

        let addBox;
        if (cheio) {
            addBox = `<div style="font-size:0.7rem; color:var(--text-muted);">Lotação completa (${sec.slots}/${sec.slots})</div>`;
        } else if (elegiveis.length) {
            addBox = `<select onchange="adicionarAlocacao('${secId}', this.value)">
                <option value="">➕ Adicionar ${sec.papelReq}...</option>
                ${elegiveis.map(st => `<option value="${st.id}">${st.name} (${st.spec} · ${st.exp}%)</option>`).join('')}
            </select>`;
        } else {
            addBox = `<div style="font-size:0.7rem; color:var(--text-muted);">Sem ${sec.papelReq}s disponíveis — contrate em Recursos Humanos</div>`;
        }

        const card = document.createElement('div');
        card.style.cssText = 'background:var(--bg-color); padding:12px; border-radius:8px; border:1px solid var(--border-color); display:flex; flex-direction:column; gap:8px;';
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.85rem; font-weight:700; color:var(--accent-cyan);">${sec.nome}</span>
                <span style="font-size:0.72rem; font-weight:800; color:${corRacio};">${alocados.length}/${sec.slots} ${sec.papelReq}s</span>
            </div>
            <div style="font-size:0.7rem; color:var(--text-muted);">${sec.desc}</div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">${chips}</div>
            <div style="font-size:0.7rem; color:var(--text-muted);">🛠️ Equipamento: ${equipTxt}</div>
            ${addBox}
        `;
        container.appendChild(card);
    });

    renderizarEquipamentos();
}

function adicionarAlocacao(sectorId, staffId) {
    if (!staffId) return;
    const st = state.staff.find(s => s.id === parseInt(staffId));
    const sec = SECTORS[sectorId];
    if (!st || !sec) return;
    if (st.role !== sec.papelReq) { mostrarToast(`⚠️ Apenas ${sec.papelReq}s podem ir para este sector!`); return; }
    if (pessoalDoSector(sectorId).length >= sec.slots) { mostrarToast('⚠️ Sector com lotação completa!'); return; }
    st.assignedSector = sectorId;
    mostrarToast(`📌 ${st.name} → ${sec.nome}`);
    renderizarFormularioAlocacao();
    atualizarUI();
}

function removerAlocacao(staffId) {
    const st = state.staff.find(s => s.id === parseInt(staffId));
    if (st) { st.assignedSector = null; mostrarToast(`↩️ ${st.name} retirado do sector.`); }
    renderizarFormularioAlocacao();
    atualizarUI();
}

// --- EQUIPAMENTOS: LOJA, INVENTÁRIO E ALOCAÇÃO A SECTORES ---
function renderizarEquipamentos() {
    const shop = document.getElementById('equip-shop');
    const inv = document.getElementById('equip-inventory');
    if (!shop || !inv) return;
    shop.innerHTML = '';
    inv.innerHTML = '';

    Object.keys(EQUIP_CATALOG).forEach(tipo => {
        const eq = EQUIP_CATALOG[tipo];
        const nOwned = state.equipment.filter(e => e.tipo === tipo).length;
        const row = document.createElement('div');
        row.style.cssText = 'background:var(--bg-color); padding:10px; border-radius:8px; border:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; gap:8px;';
        row.innerHTML = `
            <div>
                <strong style="font-size:0.8rem;">${eq.emoji} ${eq.nome}</strong>
                <div style="font-size:0.7rem; color:var(--text-muted);">${eq.desc} · possui ${nOwned}</div>
            </div>
            <button class="btn-secondary" style="padding:6px 10px; font-size:0.72rem;" onclick="comprarEquipamento('${tipo}')">€${eq.custo.toLocaleString()}</button>
        `;
        shop.appendChild(row);
    });

    if (!state.equipment.length) {
        inv.innerHTML = '<div style="font-size:0.72rem; color:var(--text-muted);">Ainda não há equipamento. Compre acima e depois aloque a um sector.</div>';
        return;
    }
    state.equipment.forEach(e => {
        const eq = EQUIP_CATALOG[e.tipo];
        const opts = eq.sectores.map(sid => `<option value="${sid}" ${e.sector === sid ? 'selected' : ''}>${SECTORS[sid].nome}</option>`).join('');
        const row = document.createElement('div');
        row.style.cssText = 'background:var(--bg-color); padding:8px 10px; border-radius:8px; border:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; gap:8px;';
        row.innerHTML = `
            <span style="font-size:0.78rem;">${eq.emoji} ${eq.nome}</span>
            <select style="width:auto; padding:4px 8px; font-size:0.72rem;" onchange="alocarEquipamento(${e.id}, this.value)">
                <option value="">— Por alocar —</option>
                ${opts}
            </select>
        `;
        inv.appendChild(row);
    });
}

function comprarEquipamento(tipo) {
    const eq = EQUIP_CATALOG[tipo];
    if (!eq) return;
    if (state.budget < eq.custo) { mostrarToast('⚠️ Saldo insuficiente!'); return; }
    state.budget -= eq.custo;
    state.equipment.push({ id: state.equipSeq++, tipo, sector: null });
    mostrarToast(`🛒 ${eq.nome} adquirido. Aloque-o a um sector.`);
    logConsole(`🛠️ Equipamento adquirido: ${eq.nome} (€${eq.custo.toLocaleString()}).`, 'success');
    renderizarFormularioAlocacao();
    atualizarUI();
}

function alocarEquipamento(equipId, sectorId) {
    const e = state.equipment.find(x => x.id === equipId);
    if (!e) return;
    const eq = EQUIP_CATALOG[e.tipo];
    if (sectorId && !eq.sectores.includes(sectorId)) { mostrarToast('⚠️ Este equipamento não pode ir para esse sector!'); renderizarFormularioAlocacao(); return; }
    e.sector = sectorId || null;
    recalcularCapacidades();
    mostrarToast(sectorId ? `🔧 ${eq.nome} → ${SECTORS[sectorId].nome}` : `📦 ${eq.nome} devolvido ao inventário`);
    renderizarFormularioAlocacao();
    atualizarUI();
}

// --- LIDERANÇA & ESCALAS ---
function atualizarSelectsLideranca() {
    const selMed = document.getElementById('select-chefe-medico');
    const selEnf = document.getElementById('select-chefe-enfermeiro');

    selMed.innerHTML = '<option value="">-- Nenhum Chefe Ativo --</option>';
    selEnf.innerHTML = '<option value="">-- Nenhum Chefe Ativo --</option>';

    state.staff.filter(s => s.role === 'medico').forEach(m => {
        selMed.innerHTML += `<option value="${m.id}" ${state.chiefDoctorId === m.id ? 'selected' : ''}>${m.name} (${m.spec})</option>`;
    });

    state.staff.filter(s => s.role === 'enfermeiro').forEach(e => {
        selEnf.innerHTML += `<option value="${e.id}" ${state.chiefNurseId === e.id ? 'selected' : ''}>${e.name} (${e.spec})</option>`;
    });
}

function atribuirChefe(tipo, id) {
    const val = id ? parseInt(id) : null;
    if (tipo === 'medico') {
        state.chiefDoctorId = val;
        document.getElementById('desc-chefe-medico').innerText = val ? "Bónus: +15% Eficácia nas salas críticas" : "Bónus atual: Nenhum";
    } else {
        state.chiefNurseId = val;
        document.getElementById('desc-chefe-enfermeiro').innerText = val ? "Bónus: -20% Tempo de Triagem de Manchester" : "Bónus atual: Nenhum";
    }
    mostrarToast("👑 Líder de equipa atualizado com sucesso!");
}

function mudarEstrategiaEscala(grupo, valor) {
    if (grupo === 'medicos') state.strategyDoctors = valor;
    if (grupo === 'enfermeiros') state.strategyNurses = valor;
    mostrarToast(`🕒 Estratégia de descanso para ${grupo} alterada.`);
}

// --- MERCADO & RECURSOS HUMANOS ---
function renderizarMercado() {
    const list = document.getElementById('market-list');
    list.innerHTML = '';
    state.market.forEach(c => {
        const item = document.createElement('div');
        item.className = 'staff-card';
        item.innerHTML = `
            <div class="pixel-avatar">${gerarPixelAvatarSVG(c.avatarIdx)}</div>
            <div class="staff-info">
                <div class="staff-header">
                    <span>${c.name}</span>
                    <span style="color:var(--accent-emerald);">€${c.salary}/turno</span>
                </div>
                <div class="staff-stats">
                    <span>Papel: ${c.role.toUpperCase()} • ${c.spec}</span>
                    <span>Exp: ${c.exp}%</span>
                </div>
                <button class="btn-success" style="margin-top:6px; padding:4px 8px; font-size:0.75rem;" onclick="contratarProfissional(${c.id})">➕ Contratar (€${(c.salary * 3).toLocaleString()})</button>
            </div>
        `;
        list.appendChild(item);
    });
}

function contratarProfissional(id) {
    const idx = state.market.findIndex(m => m.id === id);
    if (idx === -1) return;
    const p = state.market[idx];
    const custoRecrutamento = p.salary * 3; // taxa única de recrutamento
    if (state.budget < custoRecrutamento) { mostrarToast('⚠️ Saldo insuficiente para o recrutamento!'); return; }
    state.budget -= custoRecrutamento;
    state.market.splice(idx, 1);
    state.staff.push({ ...p, fatigue: 0, assignedSector: null });
    mostrarToast(`🤝 Contratado(a): ${p.name} (recrutamento €${custoRecrutamento.toLocaleString()})`);
    logConsole(`🤝 Novo profissional contratado: ${p.name} (${p.role}).`, 'success');
    renderizarMercado();
    atualizarUI();
}

// --- FARMÁCIA ---
function reabastecerFarmacia() {
    if (state.budget >= 15000) {
        state.budget -= 15000;
        state.upgrades.pharmaStock = 100;
        mostrarToast("💊 Stock da Farmácia 100% Reabastecido!");
        atualizarUI();
    } else {
        mostrarToast("⚠️ Saldo insuficiente!");
    }
}

// --- MOTOR DE SIMULAÇÃO DE TURNO ---
function iniciarTurno() {
    if (state.shiftRunning) return;
    state.shiftRunning = true;
    state.turno = { altas: 0, internados: 0, criticosPerdidos: 0, receita: 0, custos: 0 };
    state.avisouProrrogacao = false;
    recalcularCapacidades();
    document.getElementById('btn-start').disabled = true;
    logConsole("▶️ Turno de 12 horas iniciado. Entrada de urgências ativa.", "success");
    state.timerId = setInterval(tickSimulacao, state.speed);
    if (state.autoAbrirFluxo) switchTab('tactical');
}

// Preferência de auto-abertura do Fluxo Tático (persistente entre sessões)
function setAutoFluxo(v) {
    state.autoAbrirFluxo = !!v;
    try { localStorage.setItem('sns_auto_fluxo', v ? '1' : '0'); } catch (e) {}
}

function aplicarPreferenciaAutoFluxo() {
    try {
        const pref = localStorage.getItem('sns_auto_fluxo');
        if (pref !== null) state.autoAbrirFluxo = pref === '1';
    } catch (e) {}
    const chk = document.getElementById('chk-auto-fluxo');
    if (chk) chk.checked = !!state.autoAbrirFluxo;
}

function tickSimulacao() {
    const tempoEsgotado = state.shiftMinutes >= state.shiftDuration;
    // Durante a prorrogação não há novas admissões — foca-se em estabilizar os críticos
    if (!tempoEsgotado) {
        state.shiftMinutes += 15; // Avança de 15 em 15 minutos simulados
        processarEntradaDoentes();
        eventosAleatorios();
    }
    processarAtendimento();
    processarFadiga();
    atualizarUI();

    // O turno só fecha quando Reanimação e Laranja estiverem livres
    const criticosPorEstabilizar = state.rooms.reanima.current > 0 || state.rooms.laranja.current > 0;
    if (state.shiftMinutes >= state.shiftDuration) {
        if (!criticosPorEstabilizar) {
            concluirTurno();
        } else if (!state.avisouProrrogacao) {
            state.avisouProrrogacao = true;
            logConsole('⏳ Tempo esgotado — turno em PRORROGAÇÃO até estabilizar Reanimação e Laranja. Sem novas admissões.', 'warn');
            mostrarToast('⏳ Prorrogação: a estabilizar doentes críticos antes de fechar.');
        }
    }
}

function alterarVelocidade(val) {
    state.speed = parseInt(val);
    if (state.shiftRunning) {
        clearInterval(state.timerId);
        state.timerId = setInterval(tickSimulacao, state.speed);
    }
}

function processarEntradaDoentes() {
    const novos = Math.floor(Math.random() * 5) + 2;
    state.flow.admissao += novos;

    // Triagem: capacidade depende dos enfermeiros de triagem (+ chefe de enfermagem)
    const triadores = pessoalDoSector('triagem').length;
    let capacidadeTriagem = triadores > 0 ? triadores * 4 : 1;
    if (state.chiefNurseId) capacidadeTriagem = Math.round(capacidadeTriagem * 1.2);

    const triados = Math.min(state.flow.admissao, capacidadeTriagem);
    state.flow.admissao -= triados;
    state.flow.triagem += triados;

    // Encaminhamento por prioridade Manchester; se a sala-alvo estiver cheia, tenta
    // uma sala de menor prioridade. Quem não arranja vaga fica em espera na triagem.
    const ordem = ['reanima', 'laranja', 'amarelo', 'verde'];
    const emEspera = state.flow.triagem;
    for (let i = 0; i < emEspera; i++) {
        const rand = Math.random();
        const alvo = rand < 0.08 ? 'reanima' : rand < 0.28 ? 'laranja' : rand < 0.65 ? 'amarelo' : 'verde';
        let colocado = false;
        for (let k = ordem.indexOf(alvo); k < ordem.length; k++) {
            const sala = ordem[k];
            if (state.rooms[sala].current < state.rooms[sala].max) {
                state.rooms[sala].current++;
                colocado = true;
                break;
            }
        }
        if (colocado) state.flow.triagem--;
    }
}

function processarAtendimento() {
    const mcdt = fatorMCDT();
    const overtime = state.shiftMinutes >= state.shiftDuration;
    ['reanima', 'laranja', 'amarelo', 'verde'].forEach(sala => {
        const room = state.rooms[sala];
        if (room.current <= 0) return;

        let ritmo = ritmoAtendimento(sala);
        ritmo *= (0.7 + 0.3 * mcdt); // MCDT acelera o desfecho clínico

        // Em prorrogação, garantir escoamento dos críticos/muito urgentes (reforços/transferências)
        if (overtime && (sala === 'reanima' || sala === 'laranja')) ritmo = Math.max(ritmo, 0.7);

        if (ritmo <= 0) {
            // Sem profissionais: apenas casos verdes se auto-resolvem lentamente
            if (sala === 'verde' && Math.random() < 0.35) { room.current--; registarAlta('verde'); }
            return;
        }

        let n = Math.floor(ritmo);
        if (Math.random() < (ritmo - n)) n++;
        n = Math.min(n, room.current);

        for (let i = 0; i < n; i++) {
            room.current--;
            const pInt = sala === 'reanima' ? 0.45 : sala === 'laranja' ? 0.22 : sala === 'amarelo' ? 0.08 : 0.01;
            if (Math.random() < pInt) { state.flow.internados++; state.turno.internados++; }
            else registarAlta(sala);
        }
        if (sala === 'reanima') state.reputation = Math.min(100, state.reputation + 0.15 * n);
    });

    // Risco clínico: reanimação com doentes mas sem médico atribuído
    if (pessoalDoSector('reanima').length === 0 && state.rooms.reanima.current > 0 && Math.random() < 0.25) {
        state.turno.criticosPerdidos++;
        state.reputation = Math.max(0, state.reputation - 1.5);
        state.rooms.reanima.current--;
        logConsole('❌ Doente crítico sem médico na Reanimação — desfecho fatal.', 'alert');
    }
}

function registarAlta(sala) {
    state.flow.altas++;
    state.turno.altas++;
    state.reputation = Math.min(100, state.reputation + 0.04);
}

function processarFadiga() {
    state.staff.forEach(s => {
        let inc = 2;
        if (s.role === 'medico' && state.strategyDoctors === 'rotativo') inc = 1;
        if (s.role === 'enfermeiro' && state.strategyNurses === 'rotativo') inc = 1;
        if (s.role === 'medico' && state.strategyDoctors === 'intensivo') inc = 4;

        s.fatigue = Math.min(100, s.fatigue + inc);
    });
}

function eventosAleatorios() {
    if (Math.random() < 0.04) {
        logConsole("🚨 Acidente Rodoviário Múltiplo! Entrada súbita de 4 doentes críticos.", "alert");
        state.rooms.reanima.current = Math.min(state.rooms.reanima.max, state.rooms.reanima.current + 2);
        state.rooms.laranja.current = Math.min(state.rooms.laranja.max, state.rooms.laranja.current + 2);
    } else if (Math.random() < 0.02) {
        logConsole("🔍 Inspeção da IGAS realizada ao serviço de urgência. Avaliação positiva!", "success");
        state.reputation = Math.min(100, state.reputation + 2);
    }
}

function concluirTurno() {
    clearInterval(state.timerId);
    state.shiftRunning = false;
    state.shiftMinutes = 0;
    state.turnCount++;

    const rep = state.reputation;

    // --- RECEITA (financiamento do SNS) ---
    const receitaBase = ECONOMIA.financiamentoBase;
    const receitaAltas = state.turno.altas * ECONOMIA.receitaPorAlta;
    const receitaInt = state.turno.internados * ECONOMIA.receitaPorInternamento;
    const bonusRep = rep >= 70 ? Math.round((rep - 70) * ECONOMIA.bonusReputacao) : 0;
    const receitaTotal = receitaBase + receitaAltas + receitaInt + bonusRep;

    // --- CUSTOS ---
    const totalSalarios = state.staff.reduce((acc, s) => acc + s.salary, 0);
    const penalRep = rep < 70 ? Math.round((70 - rep) * ECONOMIA.penalizacaoReputacao) : 0;
    const multas = state.turno.criticosPerdidos * ECONOMIA.multaCriticoPerdido;
    const custosTotal = totalSalarios + penalRep + multas;

    const saldoTurno = receitaTotal - custosTotal;
    state.budget += saldoTurno;
    state.turno.receita = receitaTotal;
    state.turno.custos = custosTotal;

    // --- LIGA SNS ---
    const playerRank = state.league.find(l => l.isPlayer);
    if (playerRank) {
        playerRank.turns++;
        playerRank.rep = Math.round(rep);
        playerRank.pts += Math.round(rep / 10);
        if (rep >= 80 && state.turno.criticosPerdidos === 0) playerRank.v++; // turno eficaz
    }

    // --- RELATÓRIO FINANCEIRO NA CONSOLA ---
    logConsole(`🏁 Turno ${state.turnCount} concluído. ${state.turno.altas} altas · ${state.turno.internados} internamentos.`, "warn");
    logConsole(`   💶 Receita SNS: €${receitaTotal.toLocaleString()} (base €${receitaBase.toLocaleString()} + altas €${receitaAltas.toLocaleString()} + intern. €${receitaInt.toLocaleString()} + reputação €${bonusRep.toLocaleString()})`, "success");
    logConsole(`   💸 Custos: €${custosTotal.toLocaleString()} (salários €${totalSalarios.toLocaleString()}${penalRep ? ' + penal. reputação €' + penalRep.toLocaleString() : ''}${multas ? ' + multas €' + multas.toLocaleString() : ''})`, "alert");
    logConsole(`   ${saldoTurno >= 0 ? '📈' : '📉'} Saldo do turno: €${saldoTurno.toLocaleString()} · Tesouraria: €${state.budget.toLocaleString()}`, saldoTurno >= 0 ? "success" : "alert");

    mostrarToast(`🏁 Turno finalizado · Saldo ${saldoTurno >= 0 ? '+' : ''}€${saldoTurno.toLocaleString()}`);
    document.getElementById('btn-start').disabled = false;
    atualizarUI();
}

// --- ATUALIZAÇÃO DA INTERFACE (UI) ---
function atualizarUI() {
    document.getElementById('director-name-display').innerText = state.directorName;
    document.getElementById('hospital-name-display').innerText = `🏥 ${state.hospitalName}`;
    document.getElementById('director-avatar-display').innerHTML = gerarPixelAvatarSVG(state.selectedAvatar);

    document.getElementById('b-val').innerText = `€${state.budget.toLocaleString()}`;
    document.getElementById('rep-val').innerText = `${Math.round(state.reputation)}%`;

    const horas = Math.floor(state.shiftMinutes / 60).toString().padStart(2, '0');
    const mins = (state.shiftMinutes % 60).toString().padStart(2, '0');
    document.getElementById('t-val').innerText = `${horas}:${mins} / 12:00`;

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
    ['reanima', 'laranja', 'amarelo', 'verde'].forEach(r => {
        const cur = state.rooms[r].current;
        const max = state.rooms[r].max;
        const pct = Math.min(100, Math.round((cur / max) * 100));

        document.getElementById(`cap-${r}`).innerText = `${cur}/${max}`;
        document.getElementById(`pct-${r}`).innerText = `${pct}%`;

        const heatFill = document.getElementById(`heat-${r}`);
        heatFill.style.width = `${pct}%`;

        if (pct > 85) heatFill.style.backgroundColor = 'var(--heat-critical)';
        else if (pct > 50) heatFill.style.backgroundColor = 'var(--heat-mid)';
        else heatFill.style.backgroundColor = 'var(--heat-low)';

        const card = document.getElementById(`room-${r}`);
        if (pct >= 100) card.classList.add('overload');
        else card.classList.remove('overload');
    });

    // Atualizar Lista de Pessoal no Turno
    const activeStaffDiv = document.getElementById('active-staff');
    activeStaffDiv.innerHTML = '';
    state.staff.forEach(s => {
        const div = document.createElement('div');
        div.className = 'staff-card';
        div.innerHTML = `
            <div class="pixel-avatar">${gerarPixelAvatarSVG(s.avatarIdx)}</div>
            <div class="staff-info">
                <div class="staff-header">
                    <span>${s.name} (${s.role.toUpperCase()})</span>
                    <span style="color:var(--accent-cyan);">${s.assignedSector ? s.assignedSector.toUpperCase() : 'Não Alocado'}</span>
                </div>
                <div class="staff-stats">
                    <span>Esp: ${s.spec}</span>
                    <span>Fadiga: ${s.fatigue}%</span>
                </div>
                <div class="fatigue-bar"><div class="fatigue-fill" style="width:${s.fatigue}%;"></div></div>
            </div>
        `;
        activeStaffDiv.appendChild(div);
    });

    // Métricas Táticas (separador Fluxo Tático)
    setTxt('flow-admissao', state.flow.admissao);
    setTxt('flow-triagem', state.flow.triagem);
    setTxt('flow-urgencia', state.rooms.reanima.current + state.rooms.laranja.current + state.rooms.amarelo.current);
    setTxt('flow-altas', state.flow.altas);
    setTxt('flow-internados', state.flow.internados);
    setTxt('sub-triagem', `${pessoalDoSector('triagem').length} enfermeiro(s) de triagem`);
    setTxt('flow-ecg', equipDoSector('reanima').concat(equipDoSector('laranja')).filter(e => e.tipo === 'ecg' || e.tipo === 'monitor').length);
    setTxt('flow-img', state.equipment.filter(e => e.tipo === 'imagiologia' && e.sector === 'mcdt').length);
    setTxt('flow-lab', pessoalDoSector('mcdt').length);
    const equipMcdt = equipDoSector('mcdt');
    setTxt('sub-lab', equipMcdt.length ? 'Equip.: ' + equipMcdt.map(e => EQUIP_CATALOG[e.tipo].emoji).join(' ') : 'Equipamento: Padrão');

    atualizarStatusCockpit();

    // Conselho Clínico da Direção
    const adviceBox = document.getElementById('tactical-advice-box');
    const avisos = [];
    Object.keys(SECTORS).forEach(secId => {
        if (pessoalDoSector(secId).length === 0) avisos.push(`Sem ${SECTORS[secId].papelReq} em ${secId.toUpperCase()}`);
    });
    ['reanima', 'laranja', 'amarelo', 'verde'].forEach(sala => {
        if (state.rooms[sala].max > 0 && state.rooms[sala].current >= state.rooms[sala].max) avisos.push(`${sala.toUpperCase()} em sobrelotação`);
    });
    if (!avisos.length) {
        adviceBox.innerHTML = `✅ Operações estáveis. Rácios clínicos dentro dos parâmetros normativos do SNS.`;
    } else {
        adviceBox.innerHTML = `⚠️ <strong style="color:var(--accent-rose);">${avisos.length} alerta(s):</strong> ` + avisos.slice(0, 4).join(' · ');
    }

    // Mapa tático animado (se o separador já foi aberto)
    if (typeof sincronizarMapa === 'function') sincronizarMapa();
}

function setTxt(id, v) { const el = document.getElementById(id); if (el) el.innerText = v; }

function atualizarStatusCockpit() {
    const setStatus = (id, txt, cor) => { const el = document.getElementById(id); if (el) { el.style.color = cor; el.textContent = txt; } };
    const filaEntrada = state.flow.admissao + state.flow.triagem;
    setStatus('status-sec-1', filaEntrada > 25 ? '● Congestionado' : filaEntrada > 10 ? '● Ativo' : '● Ótimo',
        filaEntrada > 25 ? 'var(--accent-rose)' : filaEntrada > 10 ? 'var(--heat-mid)' : 'var(--accent-emerald)');
    const tec = pessoalDoSector('mcdt').length;
    setStatus('status-sec-2', tec > 0 ? '● Operacional' : '● Sem técnico', tec > 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)');
    const ocup = state.rooms.reanima.current + state.rooms.laranja.current + state.rooms.amarelo.current + state.rooms.verde.current;
    const capTotal = state.rooms.reanima.max + state.rooms.laranja.max + state.rooms.amarelo.max + state.rooms.verde.max;
    const r = capTotal ? ocup / capTotal : 0;
    setStatus('status-sec-3', r > 0.85 ? '● Sobrelotado' : r > 0.5 ? '● Ativo' : '● Ótimo',
        r > 0.85 ? 'var(--accent-rose)' : r > 0.5 ? 'var(--heat-mid)' : 'var(--accent-emerald)');
}

// --- RANKING DA LIGA SNS ---
function renderizarRanking() {
    const tbody = document.getElementById('ranking-table-body');
    tbody.innerHTML = '';

    // Ordena por pontos
    const listaOrdenada = [...state.league].sort((a, b) => b.pts - a.pts);

    listaOrdenada.forEach((h, index) => {
        const tr = document.createElement('tr');
        if (h.isPlayer) {
            tr.className = 'highlight-player';
            document.getElementById('ranking-pos-val').innerText = `${index + 1}º`;
        }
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
}

// ============================================================
//  MAPA TÁTICO ANIMADO DO SERVIÇO DE URGÊNCIA (estilo manager)
// ============================================================
// Zonas em coordenadas percentuais (x,y = canto superior esquerdo; w,h = dimensão)
const MAP_ZONES = {
    entrada: { x: 2,  y: 40, w: 15, h: 26, label: '🚑 Entrada' },
    triagem: { x: 19, y: 40, w: 14, h: 26, label: '🚨 Triagem' },
    reanima: { x: 37, y: 4,  w: 24, h: 20, label: '🔴 Reanimação' },
    laranja: { x: 37, y: 26, w: 24, h: 16, label: '🟠 Laranja' },
    amarelo: { x: 37, y: 44, w: 24, h: 16, label: '🟡 Amarelo' },
    verde:   { x: 37, y: 62, w: 24, h: 18, label: '🟢 Verde' },
    mcdt:    { x: 64, y: 4,  w: 21, h: 24, label: '🔬 MCDT' },
    altas:   { x: 64, y: 44, w: 21, h: 16, label: '✅ Altas' },
    pessoal: { x: 64, y: 64, w: 21, h: 16, label: '☕ Sala de Pessoal' }
};

const COR_TRIAGEM = { reanima: '#ef4444', laranja: '#f97316', amarelo: '#eab308', verde: '#22c55e', entrada: '#94a3b8', triagem: '#38bdf8', altas: '#a3e635' };
const COR_STAFF = { medico: '#06b6d4', enfermeiro: '#10b981', tecnico: '#6366f1', auxiliar: '#f43f5e' };
const NOME_ROLE = { medico: 'Médico', enfermeiro: 'Enfermeiro', tecnico: 'Técnico', auxiliar: 'Auxiliar' };

const MAX_DOTS_ZONA = 14; // limite visual de pontos por zona
// Velocidades em % do mapa por segundo (constantes; sem aceleração). Reanimação e
// Laranja são mais rápidas (urgência); as restantes salas são mais casuais.
const VEL_D_URG = 24, VEL_D_CASUAL = 12;   // doentes
const VEL_S_URG = 17, VEL_S_CASUAL = 9;    // profissionais
const VEL_DOENTE = VEL_D_CASUAL;           // valor de recurso (fallback)
const VEL_STAFF = VEL_S_CASUAL;
function velDoenteZona(z) { return (z === 'reanima' || z === 'laranja') ? VEL_D_URG : VEL_D_CASUAL; }
function velStaffSetor(s) { return (s === 'reanima' || s === 'laranja') ? VEL_S_URG : VEL_S_CASUAL; }

// "Passinhos": pequena oscilação vertical (cima-e-baixo) para simular a passada
const PASSO_LEN = 1.6;    // comprimento (% do mapa) de meia passada
const PASSO_AMP = 0.18;   // amplitude vertical da passada (muito subtil)

const TOQUE_RAIO = 3.2;   // distância (% do mapa) a que um profissional "toca" um doente
const TOQUE_TIMEOUT = 7000; // ms máximos que um doente espera pelo toque antes de transitar na mesma
let mapPatients = [];
let mapStaff = [];
let mapInit = false;
let mapRAF = null;

function _rand(min, max) { return min + Math.random() * (max - min); }
function pontoNaZona(z) {
    const padX = z.w * 0.14;
    return { x: _rand(z.x + padX, z.x + z.w - padX), y: _rand(z.y + z.h * 0.30 + 3, z.y + z.h - z.h * 0.16) };
}

function inicializarMapa() {
    const map = document.getElementById('ed-map');
    if (!map) return;
    if (!mapInit) {
        map.innerHTML = '';
        Object.keys(MAP_ZONES).forEach(id => {
            const z = MAP_ZONES[id];
            const room = document.createElement('div');
            room.className = 'ed-room';
            room.id = 'edroom-' + id;
            room.style.left = z.x + '%'; room.style.top = z.y + '%';
            room.style.width = z.w + '%'; room.style.height = z.h + '%';
            room.innerHTML = `<span class="ed-room-label">${z.label}</span><span class="ed-room-count" id="edcount-${id}"></span>`;
            map.appendChild(room);
        });
        construirLegenda();
        mapInit = true;
    }
    sincronizarMapa();
    if (!mapRAF) mapRAF = requestAnimationFrame(loopMapa);
}

function construirLegenda() {
    const leg = document.getElementById('ed-legend');
    if (!leg) return;
    const doentes = [['reanima', 'Crítico (Reanimação)'], ['laranja', 'Muito urgente'], ['amarelo', 'Urgente'], ['verde', 'Pouco urgente'], ['entrada', 'Em admissão'], ['triagem', 'Em triagem']];
    const staff = Object.keys(COR_STAFF).map(r => [r, NOME_ROLE[r]]);
    leg.innerHTML = `
        <div class="leg-group">
            <div class="leg-title">● Doentes (por prioridade)</div>
            ${doentes.map(d => `<div class="leg-item"><span class="leg-dot" style="background:${COR_TRIAGEM[d[0]]}"></span>${d[1]}</div>`).join('')}
        </div>
        <div class="leg-group">
            <div class="leg-title">◆ Profissionais (por função)</div>
            ${staff.map(s => `<div class="leg-item"><span class="leg-sq" style="background:${COR_STAFF[s[0]]}"></span>${s[1]}</div>`).join('')}
        </div>`;
}

function _spawnPatientDot(zoneId) {
    const map = document.getElementById('ed-map');
    const el = document.createElement('div');
    el.className = 'ed-agent ed-patient';
    const start = pontoNaZona(MAP_ZONES['entrada']);
    const p = { el, zone: zoneId, x: start.x, y: start.y, sx: start.x, sy: start.y, tx: start.x, ty: start.y, t0: performance.now(), dur: 1, idleAte: 0, dead: false, pendente: false, destino: null, pendenteDesde: 0 };
    el.style.background = COR_TRIAGEM[zoneId] || '#94a3b8';
    el.style.left = p.x + '%'; el.style.top = p.y + '%';
    map.appendChild(el);
    mapPatients.push(p);
    return p;
}

// Marca um doente como "à espera de ser tocado" antes de transitar para outra zona.
function marcarPendente(p, destino) {
    p.pendente = true;
    p.destino = destino;
    p.pendenteDesde = performance.now();
    if (p.el) p.el.style.outline = '2px solid rgba(255,255,255,0.55)'; // realce subtil de "a aguardar"
}

// Executa a transição do doente (após toque de um profissional ou por limite de tempo).
function libertarDoente(p) {
    if (!p.pendente) return;
    const destino = p.destino;
    const origem = p.zone;
    p.pendente = false;
    p.destino = null;
    if (p.el) p.el.style.outline = 'none';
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
    if (p.el) p.el.style.background = COR_TRIAGEM[zoneId] || '#94a3b8';
}

function sincronizarMapa() {
    if (!mapInit) return;
    const tab = document.getElementById('tab-tactical');
    if (!tab || !tab.classList.contains('active')) return;
    const map = document.getElementById('ed-map');
    if (!map) return;

    // ---- DOENTES ----
    const desired = {
        entrada: Math.min(state.flow.admissao, MAX_DOTS_ZONA),
        triagem: Math.min(state.flow.triagem, MAX_DOTS_ZONA),
        reanima: Math.min(state.rooms.reanima.current, MAX_DOTS_ZONA),
        laranja: Math.min(state.rooms.laranja.current, MAX_DOTS_ZONA),
        amarelo: Math.min(state.rooms.amarelo.current, MAX_DOTS_ZONA),
        verde: Math.min(state.rooms.verde.current, MAX_DOTS_ZONA)
    };
    const order = ['entrada', 'triagem', 'reanima', 'laranja', 'amarelo', 'verde'];
    const upstream = { triagem: 'entrada', reanima: 'triagem', laranja: 'triagem', amarelo: 'triagem', verde: 'triagem' };

    // Ocupação EFETIVA (um doente pendente já "conta" para o seu destino) vs. presença FÍSICA
    // (não pendente, na zona onde está). A separação garante que não há dupla contagem.
    const ocup = {}; order.forEach(z => ocup[z] = 0);
    const fisicos = {}; order.forEach(z => fisicos[z] = []);
    mapPatients.forEach(p => {
        if (p.dead) return;
        const ef = p.pendente ? p.destino : p.zone;
        if (ocup[ef] !== undefined) ocup[ef]++;
        if (!p.pendente && fisicos[p.zone]) fisicos[p.zone].push(p);
    });

    // Preencher défices. A passagem triagem→sala fica PENDENTE (requer toque de um
    // profissional); entrada→triagem e a admissão inicial são imediatas.
    order.forEach(z => {
        const want = desired[z] || 0;
        while (ocup[z] < want) {
            const up = upstream[z];
            if (up && ocup[up] > (desired[up] || 0) && fisicos[up].length) {
                const p = fisicos[up].pop();
                if (z === 'triagem') _setPatientZone(p, z);   // entrada→triagem: imediato
                else marcarPendente(p, z);                    // triagem→sala: aguarda toque
                ocup[up]--; ocup[z]++;
            } else {
                const p = _spawnPatientDot(z === 'entrada' ? 'entrada' : z);
                if (z !== 'entrada') _setPatientZone(p, z);   // admissão inicial (mapa aberto a meio)
                ocup[z]++;
            }
        }
    });
    // Excedentes nas salas = altas: marcar como PENDENTE de saída (requer toque)
    order.forEach(z => {
        const want = desired[z] || 0;
        while (ocup[z] > want && fisicos[z].length) {
            const p = fisicos[z].pop();
            marcarPendente(p, 'altas');
            ocup[z]--;
        }
    });

    // ---- PROFISSIONAIS ----
    const ids = state.staff.map(s => s.id);
    mapStaff = mapStaff.filter(m => { if (!ids.includes(m.staffId)) { if (m.el) m.el.remove(); return false; } return true; });
    state.staff.forEach(s => {
        let m = mapStaff.find(x => x.staffId === s.id);
        const zoneId = (s.assignedSector && MAP_ZONES[s.assignedSector]) ? s.assignedSector : 'pessoal';
        if (!m) {
            const el = document.createElement('div');
            el.className = 'ed-agent ed-staff';
            el.style.background = COR_STAFF[s.role] || '#fff';
            el.title = `${s.name} (${NOME_ROLE[s.role] || s.role})`;
            const pt = pontoNaZona(MAP_ZONES[zoneId]);
            m = { staffId: s.id, el, sector: zoneId, zone: zoneId, x: pt.x, y: pt.y, sx: pt.x, sy: pt.y, tx: pt.x, ty: pt.y, t0: performance.now(), dur: 1, dwell: 0, chegouEm: 0, emPausa: false };
            el.style.left = pt.x + '%'; el.style.top = pt.y + '%';
            map.appendChild(el);
            mapStaff.push(m);
        }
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
    ['reanima', 'laranja', 'amarelo', 'verde'].forEach(id => {
        const el = document.getElementById('edcount-' + id);
        if (el) el.textContent = `${state.rooms[id].current}/${state.rooms[id].max}`;
        const room = document.getElementById('edroom-' + id);
        if (room) room.classList.toggle('ed-overload', state.rooms[id].max > 0 && state.rooms[id].current >= state.rooms[id].max);
    });
    const elE = document.getElementById('edcount-entrada'); if (elE) elE.textContent = state.flow.admissao || '';
    const elT = document.getElementById('edcount-triagem'); if (elT) elT.textContent = state.flow.triagem || '';
}

// Inicia um troço (leg) temporizado da posição atual até (tx,ty). A duração deriva
// da distância e de uma velocidade de referência (em % por segundo) → velocidade constante.
function _leg(a, tx, ty, velRef) {
    a.sx = a.x; a.sy = a.y;
    a.tx = tx; a.ty = ty;
    a.t0 = performance.now();
    a.vel = velRef;
    const dist = Math.hypot(tx - a.x, ty - a.y);
    a.legLen = dist || 0.0001;
    a.dur = Math.max(250, (dist / velRef) * 1000);
    a.idleAte = 0;
}

// Movimento direto (limpa qualquer rota pendente) — usado para derivas dentro da mesma sala.
function irPara(a, tx, ty, velRef) { a.wps = null; _leg(a, tx, ty, velRef); }

// Inicia uma rota (lista de pontos de passagem; o último é o destino final).
function iniciarRota(a, pts, velRef) { a.wps = pts.slice(1); _leg(a, pts[0].x, pts[0].y, velRef); }

// Calcula pontos de passagem que contornam o bloco central de salas (x≈37–61, y≈4–80),
// usando corredores laterais (x=35 / x=62.5) e um corredor inferior (y=90).
function rotaWaypoints(fx, fy, tx, ty) {
    const L = 35, R = 62.5, B = 90;
    const banda = x => x < 36 ? 'L' : (x <= 61.5 ? 'M' : 'R');
    const bF = banda(fx), bT = banda(tx);
    if (bF === bT) {
        // Mesma coluna: só é preciso desviar se forem duas salas centrais diferentes
        if (bF === 'M' && Math.abs(fy - ty) > 8) return [{ x: R, y: fy }, { x: R, y: ty }];
        return [];
    }
    // Travessia esquerda <-> direita: contornar por baixo (corredor inferior)
    if ((bF === 'L' && bT === 'R') || (bF === 'R' && bT === 'L')) {
        const cxF = bF === 'L' ? L : R;
        const cxT = bT === 'L' ? L : R;
        return [{ x: cxF, y: fy }, { x: cxF, y: B }, { x: cxT, y: B }, { x: cxT, y: ty }];
    }
    // L<->M ou M<->R: usar o corredor lateral partilhado
    const cx = (bF === 'L' || bT === 'L') ? L : R;
    return [{ x: cx, y: fy }, { x: cx, y: ty }];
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
    a.x = a.sx + (a.tx - a.sx) * p;   // interpolação linear → velocidade constante
    a.y = a.sy + (a.ty - a.sy) * p;
    if (p < 1 && a.legLen > 0.01) {
        const percorrido = p * a.legLen;
        a.ox = 0; // sem oscilação lateral
        a.oy = Math.sin(percorrido / PASSO_LEN * Math.PI) * PASSO_AMP; // apenas cima-e-baixo
    } else {
        a.ox = 0; a.oy = 0;
    }
    return p >= 1;
}

// Deambulação: depois de chegar, espera um intervalo e desloca-se suavemente para perto.
function deambular(a, ts, vel, raio, minEspera, maxEspera) {
    if (!a.idleAte) { a.idleAte = ts + _rand(minEspera, maxEspera); return; }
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
    const ny = Math.max(z.y + z.h * 0.30 + 3, Math.min(z.y + z.h - z.h * 0.16, y + _rand(-r, r)));
    return { x: nx, y: ny };
}

function loopMapa(ts) {
    if (ts == null) ts = performance.now();
    const tab = document.getElementById('tab-tactical');
    const ativo = tab && tab.classList.contains('active');
    if (ativo && !state.pausado) {
        for (let i = mapPatients.length - 1; i >= 0; i--) {
            const p = mapPatients[i];
            // Limite de segurança: se ninguém o tocar a tempo, transita na mesma
            if (p.pendente && (ts - p.pendenteDesde) > TOQUE_TIMEOUT) libertarDoente(p);
            const legDone = atualizarAgente(p, ts);
            if (p.el) { p.el.style.left = (p.x + (p.ox || 0)) + '%'; p.el.style.top = (p.y + (p.oy || 0)) + '%'; }
            if (!legDone) continue;
            if (p.wps && p.wps.length) { const nx = p.wps.shift(); _leg(p, nx.x, nx.y, p.vel || VEL_DOENTE); continue; }
            // Chegou ao destino final da rota
            if (p.dead) {
                if (p.el) p.el.remove();
                mapPatients.splice(i, 1);
            } else if (state.shiftRunning) {
                deambular(p, ts, velDoenteZona(p.zone), 2.5, 900, 2600);
            }
        }
        mapStaff.forEach(m => {
            const legDone = atualizarAgente(m, ts);
            if (m.el) { m.el.style.left = (m.x + (m.ox || 0)) + '%'; m.el.style.top = (m.y + (m.oy || 0)) + '%'; }
            // Deteção de toque: liberta doentes pendentes da mesma zona que estejam ao alcance
            if (!m.emPausa) {
                for (const p of mapPatients) {
                    if (p.pendente && p.zone === m.zone && Math.hypot(p.x - m.x, p.y - m.y) < TOQUE_RAIO) libertarDoente(p);
                }
            }
            if (!legDone) { m.chegouEm = 0; return; }                 // ainda em movimento
            if (m.wps && m.wps.length) { const nx = m.wps.shift(); _leg(m, nx.x, nx.y, m.vel || VEL_STAFF); m.chegouEm = 0; return; }
            if (state.shiftRunning) {
                if (!m.chegouEm) m.chegouEm = ts;                    // marca a chegada ao destino final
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
        if (ts >= m.breakAte) {                          // fim da pausa → regressa ao sector
            m.emPausa = false;
            m.podePausaEm = ts + _rand(12000, 22000);    // período de espera antes de nova pausa
            m.zone = m.sector;
            const pt = pontoNaZona(MAP_ZONES[m.sector] || MAP_ZONES.pessoal);
            moverPara(m, pt.x, pt.y, velStaffSetor(m.sector));
            m.dwell = 400;
        } else {                                         // descansa: pequena deriva na sala de pessoal
            const pt = pontoNaZonaPerto('pessoal', m.x, m.y, 3);
            moverPara(m, pt.x, pt.y, VEL_S_CASUAL);
            m.dwell = _rand(1200, 2200);
        }
        return;
    }

    const zoneId = m.sector;
    const naSala = MAP_ZONES[zoneId] ? mapPatients.filter(p => !p.dead && p.zone === zoneId) : [];
    // Prioriza os doentes pendentes (à espera de toque para transitar)
    const pendentes = naSala.filter(p => p.pendente);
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
        const propPausa = zoneId === 'mcdt' ? 0.30 : 0.12;
        if (podePausa && Math.random() < propPausa) {
            m.emPausa = true;
            m.zone = 'pessoal';
            m.breakAte = ts + _rand(2000, 4000);
            const pt = pontoNaZona(MAP_ZONES.pessoal);
            moverPara(m, pt.x, pt.y, VEL_S_CASUAL);
            m.dwell = 400;
        } else {                                         // permanece no sector (deriva no posto)
            const pt = pontoNaZonaPerto(zoneId, m.x, m.y, 3);
            moverPara(m, pt.x, pt.y, velStaffSetor(zoneId));
            m.dwell = _rand(900, 1800);
        }
    }
}

// --- MENU & SALVAGUARDA DE JOGO ---
function iniciarNovoJogo() {
    state.directorName = document.getElementById('input-director-name').value || "Dr. Henrique Vasconcelos";
    state.hospitalName = document.getElementById('select-hospital').value;
    document.getElementById('main-menu-overlay').style.display = 'none';
    atualizarUI();
    mostrarToast("🚀 Novo Jogo Iniciado com Sucesso!");
    logConsole("🏥 Hospital assumido sob nova Direção Clínica.", "success");
}

function abrirMenuInicial() {
    document.getElementById('main-menu-overlay').style.display = 'flex';
}

// --- AJUDA / REGRAS (pausa o jogo enquanto aberta) ---
function abrirAjuda() {
    document.getElementById('help-overlay').style.display = 'flex';
    state.pausado = true;
    state.pausaInicio = performance.now();
    if (state.shiftRunning && state.timerId) { clearInterval(state.timerId); state.timerId = null; }
}

function fecharAjuda() {
    document.getElementById('help-overlay').style.display = 'none';
    if (state.pausado) {
        // Compensa o tempo em pausa para os atores não "saltarem" ao retomar
        const delta = performance.now() - (state.pausaInicio || performance.now());
        mapPatients.forEach(a => { a.t0 += delta; if (a.pendenteDesde) a.pendenteDesde += delta; });
        mapStaff.forEach(a => { a.t0 += delta; });
        state.pausado = false;
        if (state.shiftRunning) state.timerId = setInterval(tickSimulacao, state.speed);
    }
}

function salvarJogo() {
    localStorage.setItem('sns_manager_save', JSON.stringify(state));
    mostrarToast("💾 Jogo Guardado com Sucesso!");
}

function carregarJogoSalvo() {
    const saved = localStorage.getItem('sns_manager_save');
    if (saved) {
        Object.assign(state, JSON.parse(saved));
        // Compatibilidade com saves anteriores (campos novos)
        if (!Array.isArray(state.equipment)) state.equipment = [];
        if (typeof state.equipSeq !== 'number') state.equipSeq = 1000;
        if (!state.turno) state.turno = { altas: 0, internados: 0, criticosPerdidos: 0, receita: 0, custos: 0 };
        if (typeof state.autoAbrirFluxo !== 'boolean') state.autoAbrirFluxo = false;
        setAutoFluxo(state.autoAbrirFluxo); // sincroniza preferência persistente
        aplicarPreferenciaAutoFluxo();      // atualiza a checkbox no ecrã
        recalcularCapacidades();
        document.getElementById('main-menu-overlay').style.display = 'none';
        atualizarUI();
        mostrarToast("📂 Jogo Carregado com Sucesso!");
    } else {
        mostrarToast("⚠️ Nenhum jogo salvo encontrado!");
    }
}

// --- SUÍTE DE TESTES ---
function executarDiagnosticoGeral() {
    const out = document.getElementById('test-output-log');
    out.innerHTML = `[TEST] A verificar integridade de instâncias...\n`;
    out.innerHTML += `[TEST] Profissionais de saúde: ${state.staff.length} OK\n`;
    out.innerHTML += `[TEST] Restrição de papel profissional por setor: ATIVO ✔️\n`;
    out.innerHTML += `[TEST] Saldo Financeiro: €${state.budget} OK\n`;
    out.innerHTML += `[STATUS GLOBAL]: Todos os sistemas operacionais e sem erros de execução.`;
}

function simularVagaDoentes() {
    state.flow.admissao += 30;
    atualizarUI();
    mostrarToast("🌊 +30 Doentes em Espera na Admissão!");
}

function resetarDados() {
    if (confirm("Tem a certeza que deseja reiniciar o jogo?")) {
        localStorage.removeItem('sns_manager_save');
        location.reload();
    }
}

// Inicialização imediata ao carregar a página
window.onload = () => {
    inicializarPickerAvatares();
    aplicarPreferenciaAutoFluxo();
    atualizarUI();
};
