// --- AÇÕES DE GESTÃO (interface + estado): alocação, equipamentos, liderança, mercado, farmácia ---

// --- ALOCAÇÃO DE PESSOAL POR SECTOR (vários profissionais por sector, com rácio) ---
function renderizarFormularioAlocacao() {
    const container = document.getElementById('allocation-form');
    container.innerHTML = '';

    Object.keys(SECTORS).forEach((secId) => {
        const sec = SECTORS[secId];
        // Equipa habitual do sector (escala semanal); presentes = quem lá está agora
        const alocados = equipaDoSector(secId);
        const presentes = pessoalDoSector(secId).length;
        const cheio = presentes >= sec.slots;
        const corRacio = presentes === 0 ? 'var(--accent-rose)' : cheio ? 'var(--accent-emerald)' : 'var(--heat-mid)';
        const elegiveis = state.staff.filter((s) => s.role === sec.papelReq && !s.assignedSector && s.escala !== 'baixa');

        let chips;
        if (alocados.length) {
            chips = alocados
                .map(
                    (st) => `
                <span style="display:inline-flex; align-items:center; gap:6px; background:var(--card-bg); border:1px solid var(--border-highlight); border-radius:20px; padding:3px 8px 3px 4px; font-size:0.72rem;">
                    <span style="width:20px;height:20px;border-radius:50%;overflow:hidden;display:inline-flex;">${gerarPixelAvatarSVG(st.avatarIdx, st.role)}</span>
                    ${st.name.replace(/^(Dra?\.|Enf\.|Tec\.|Aux\.)\s*/, '')} · ${st.exp}%${deServico(st) ? ' · 🟢' : ''}
                    <button onclick="removerAlocacao(${st.id})" title="Retirar" style="background:none;color:var(--accent-rose);border:none;padding:0 2px;font-weight:800;cursor:pointer;">✕</button>
                </span>`,
                )
                .join('');
        } else {
            chips = `<span style="font-size:0.72rem; color:var(--accent-rose);">⚠️ Sem ninguém atribuído</span>`;
        }

        const equips = equipDoSector(secId);
        const equipTxt = equips.length ? equips.map((e) => EQUIP_CATALOG[e.tipo].emoji + (e.avariado ? ' (avariado)' : '')).join(' ') : '—';

        let addBox;
        if (elegiveis.length) {
            addBox = `<select onchange="adicionarAlocacao('${secId}', this.value)">
                <option value="">➕ Adicionar ${NOME_ROLE[sec.papelReq].toLowerCase()}…</option>
                ${elegiveis.map((st) => `<option value="${st.id}">${st.name} (${st.spec} · ${st.exp}%${(st.perks || []).map((id) => (PERKS[id] ? ` ${PERKS[id].emoji}` : '')).join('')})</option>`).join('')}
            </select>`;
        } else {
            addBox = `<div style="font-size:0.7rem; color:var(--text-muted);">Ninguém livre com este perfil. Contrata na área Contratação, entre turnos.</div>`;
        }

        const card = document.createElement('div');
        card.style.cssText =
            'background:var(--bg-color); padding:12px; border-radius:8px; border:1px solid var(--border-color); display:flex; flex-direction:column; gap:8px;';
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.85rem; font-weight:700; color:var(--accent-cyan);">${sec.nome}</span>
                <span style="font-size:0.72rem; font-weight:800; color:${corRacio};" title="Presentes agora / lotação · equipa na escala">${presentes}/${sec.slots} agora · equipa ${alocados.length}</span>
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
    const st = state.staff.find((s) => s.id === parseInt(staffId, 10));
    const sec = SECTORS[sectorId];
    if (!st || !sec) return;
    if (st.role !== sec.papelReq) {
        mostrarToast(`⚠️ Apenas ${sec.papelReq}s podem ir para este sector!`);
        return;
    }
    const r = alocarNoSector(st.id, sectorId);
    if (!r.ok) {
        mostrarToast(
            r.motivo === 'baixa'
                ? `⚠️ ${st.name} está de baixa.`
                : '⚠️ Sector com lotação completa nas horas do turno dele(a): muda entre turnos.',
        );
        return;
    }
    mostrarToast(`📌 ${st.name} → ${sec.nome}${r.reencaixado ? ` · escala: ${horasSemana(st)} h por semana` : ''}`);
    renderizarFormularioAlocacao();
    atualizarUI();
}

function removerAlocacao(staffId) {
    const st = state.staff.find((s) => s.id === parseInt(staffId, 10));
    if (st) {
        st.assignedSector = null;
        mostrarToast(`↩️ ${st.name} retirado do sector.`);
    }
    renderizarFormularioAlocacao();
    atualizarUI();
}

// --- EQUIPAMENTOS: LOJA, INVENTÁRIO E ALOCAÇÃO A SECTORES ---
// Tipos abertos na loja: no computador todos; em ecrãs estreitos só o primeiro, para a lista não ficar enorme
let tiposAbertosLoja = null;
function renderizarEquipamentos() {
    const shop = document.getElementById('equip-shop');
    const inv = document.getElementById('equip-inventory');
    if (!shop || !inv) return;
    shop.innerHTML = '';
    if (!tiposAbertosLoja) {
        const tipos = Object.keys(EQUIP_CATALOG);
        tiposAbertosLoja = new Set(window.innerWidth > 820 ? tipos : tipos.slice(0, 1));
    }
    inv.innerHTML = '';

    Object.keys(EQUIP_CATALOG).forEach((tipo) => {
        const eq = EQUIP_CATALOG[tipo];
        const desde = Math.min(...eq.marcas.map((marcaId) => precoEquipamento(tipo, marcaId)));
        const nOwned = state.equipment.filter((e) => e.tipo === tipo).length;
        const row = document.createElement('details');
        row.className = 'equip-tipo';
        row.open = tiposAbertosLoja.has(tipo);
        row.addEventListener('toggle', () => tiposAbertosLoja[row.open ? 'add' : 'delete'](tipo));
        row.innerHTML = `
            <summary><strong>${eq.emoji} ${eq.nome}</strong>
                <span class="equip-desc">${eq.desc} · possui ${nOwned} · ${eq.marcas.length} marcas desde €${desde.toLocaleString('pt-PT')}</span></summary>
            <div class="equip-marcas">${eq.marcas.map((marcaId) => cartaoMarca(tipo, marcaId)).join('')}</div>
        `;
        shop.appendChild(row);
    });

    if (!state.equipment.length) {
        inv.innerHTML =
            '<div style="font-size:0.72rem; color:var(--text-muted);">Ainda não há equipamento. Compra na área Contratação, entre turnos, e depois atribui-o a um sector.</div>';
        return;
    }
    state.equipment.forEach((e) => {
        const eq = EQUIP_CATALOG[e.tipo];
        const opts = eq.sectores
            .map((sid) => `<option value="${sid}" ${e.sector === sid ? 'selected' : ''}>${SECTORS[sid].nome}</option>`)
            .join('');
        const row = document.createElement('div');
        row.style.cssText =
            'background:var(--bg-color); padding:8px 10px; border-radius:8px; border:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; gap:8px;';
        row.innerHTML = `
            <span style="font-size:0.78rem;">${eq.emoji} ${nomeEquipamento(e)}${e.avariado ? ' · 🔧 avariado, parado um turno' : ''}</span>
            <select aria-label="Sector de ${nomeEquipamento(e)}" style="width:auto; padding:4px 8px; font-size:0.72rem;" onchange="alocarEquipamento(${e.id}, this.value)">
                <option value="">— Por alocar —</option>
                ${opts}
            </select>
        `;
        inv.appendChild(row);
    });
}

// Uma marca à venda: efeito, vantagens (+), desvantagens (−) e botão de compra com o preço
function cartaoMarca(tipo, marcaId) {
    const marca = MARCAS_EQUIP[marcaId];
    const preco = precoEquipamento(tipo, marcaId);
    const { efeitos, vantagens, desvantagens } = perfilMarca(tipo, marcaId);
    return `<div class="equip-marca">
        <div class="equip-marca-nome">${marca.emoji} ${marca.nome}</div>
        <div class="equip-desc">“${marca.lema}”</div>
        <div class="equip-efeito">${efeitos.join(' · ')}</div>
        <ul>${vantagens.map((t) => `<li class="equip-pro">+ ${t}</li>`).join('')}${desvantagens.map((t) => `<li class="equip-contra">− ${t}</li>`).join('')}</ul>
        <button class="btn-secondary" aria-label="Comprar ${EQUIP_CATALOG[tipo].nome} ${marca.nome} por ${preco} euros" onclick="comprarEquipamento('${tipo}', '${marcaId}')">Comprar €${preco.toLocaleString('pt-PT')}</button>
    </div>`;
}

function comprarEquipamento(tipo, marcaId = 'padrao') {
    if (!EQUIP_CATALOG[tipo]?.marcas.includes(marcaId)) return;
    const custo = precoEquipamento(tipo, marcaId);
    if (state.budget < custo) {
        mostrarToast('⚠️ Saldo insuficiente!');
        return;
    }
    state.budget -= custo;
    const novo = { id: state.equipSeq++, tipo, marca: marcaId, sector: null, avariado: false };
    state.equipment.push(novo);
    mostrarToast(`🛒 ${nomeEquipamento(novo)} adquirido. Aloque-o a um sector.`);
    logConsole(`🛠️ Equipamento adquirido: ${nomeEquipamento(novo)} (€${custo.toLocaleString('pt-PT')}).`, 'success');
    renderizarFormularioAlocacao();
    atualizarUI();
}

function alocarEquipamento(equipId, sectorId) {
    const e = state.equipment.find((x) => x.id === equipId);
    if (!e) return;
    const eq = EQUIP_CATALOG[e.tipo];
    if (sectorId && !eq.sectores.includes(sectorId)) {
        mostrarToast('⚠️ Este equipamento não pode ir para esse sector!');
        renderizarFormularioAlocacao();
        return;
    }
    e.sector = sectorId || null;
    recalcularCapacidades();
    mostrarToast(sectorId ? `🔧 ${nomeEquipamento(e)} → ${SECTORS[sectorId].nome}` : `📦 ${nomeEquipamento(e)} devolvido ao inventário`);
    renderizarFormularioAlocacao();
    atualizarUI();
}

// --- LIDERANÇA & ESCALAS ---
function atualizarSelectsLideranca() {
    const selMed = document.getElementById('select-chefe-medico');
    const selEnf = document.getElementById('select-chefe-enfermeiro');

    selMed.innerHTML = '<option value="">-- Nenhum Chefe Ativo --</option>';
    selEnf.innerHTML = '<option value="">-- Nenhum Chefe Ativo --</option>';

    state.staff
        .filter((s) => s.role === 'medico')
        .forEach((m) => {
            selMed.innerHTML += `<option value="${m.id}" ${state.chiefDoctorId === m.id ? 'selected' : ''}>${m.name} (${m.spec})</option>`;
        });

    state.staff
        .filter((s) => s.role === 'enfermeiro')
        .forEach((e) => {
            selEnf.innerHTML += `<option value="${e.id}" ${state.chiefNurseId === e.id ? 'selected' : ''}>${e.name} (${e.spec})</option>`;
        });
}

function atribuirChefe(tipo, id) {
    const val = id ? parseInt(id, 10) : null;
    if (tipo === 'medico') {
        state.chiefDoctorId = val;
        document.getElementById('desc-chefe-medico').innerText = val ? 'Bónus: +15% Eficácia nas salas críticas' : 'Bónus atual: Nenhum';
    } else {
        state.chiefNurseId = val;
        document.getElementById('desc-chefe-enfermeiro').innerText = val
            ? 'Bónus: -20% Tempo de Triagem de Manchester'
            : 'Bónus atual: Nenhum';
    }
    mostrarToast('👑 Líder de equipa atualizado com sucesso!');
}

function mudarEstrategiaEscala(grupo, valor) {
    if (grupo === 'medicos') state.strategyDoctors = valor;
    if (grupo === 'enfermeiros') state.strategyNurses = valor;
    renderizarEscala(); // o risco de baixa previsto depende da estratégia
    mostrarToast(`🕒 Estratégia de descanso para ${grupo} alterada.`);
}

// --- MERCADO & RECURSOS HUMANOS ---
function filtrarMercado() {
    const papel = document.getElementById('market-role-filter')?.value || 'todos';
    const ordem = document.getElementById('market-sort')?.value || 'equilibrado';
    const list = document.getElementById('market-list');
    list.innerHTML = '';
    const candidatos = state.market.filter((c) => papel === 'todos' || c.role === papel);
    candidatos.sort((x, y) =>
        ordem === 'experiencia'
            ? y.exp - x.exp
            : ordem === 'salario'
              ? x.salary - y.salary
              : y.exp - y.salary / 10 - (x.exp - x.salary / 10),
    );
    candidatos.forEach((c) => {
        const perks = (c.perks || [])
            .map((id) => {
                const p = PERKS[id];
                return p ? `<span class="perk-chip" title="${p.desc}">${p.emoji} ${p.nome}</span>` : '';
            })
            .join('');
        const custo = calcularCustoRecrutamento(c);
        if (custo === null) return; // candidato com dados inválidos (ex.: jogo gravado estragado): não se mostra
        const item = document.createElement('div');
        item.className = 'staff-card market-candidate';
        const afinidade = AFINIDADE_ESPECIALIDADE[c.spec]
            ? ` · rende mais em ${AFINIDADE_ESPECIALIDADE[c.spec].map((id) => NOME_SECTOR_CURTO[id]).join(', ')}`
            : '';
        item.innerHTML = `<div class="pixel-avatar">${gerarPixelAvatarSVG(c.avatarIdx, c.role)}</div><div class="staff-info"><div class="staff-header"><span>${c.name}</span><span>€${c.salary}/turno</span></div><div class="staff-stats"><span>${c.role.toUpperCase()} · ${c.spec}</span><span>Experiência: ${c.exp}%${afinidade}</span></div><div class="market-perks"><strong>Perks:</strong> ${perks || 'Sem vantagens'}</div><div class="market-atributos">${htmlAtributosCandidato(c)}</div>${htmlNegociacao(c, custo)}</div>`;
        list.appendChild(item);
    });
    candidatos.forEach((c) => atualizarNegociacao(c.id)); // hipótese de aceitar (js/ficha.js)
    const resumo = document.getElementById('market-summary');
    if (resumo) resumo.textContent = `${candidatos.length} candidato(s) · orçamento: €${state.budget.toLocaleString('pt-PT')}`;
}
function renderizarMercado() {
    filtrarMercado();
    renderizarInternato(); // js/ficha.js
}
// --- FARMÁCIA ---
function reabastecerFarmacia() {
    if (state.budget >= FARMACIA.custoReabastecer) {
        state.budget -= FARMACIA.custoReabastecer;
        state.upgrades.pharmaStock = 100;
        mostrarToast('💊 Stock da Farmácia 100% Reabastecido!');
        atualizarUI();
    } else {
        mostrarToast('⚠️ Saldo insuficiente!');
    }
}

// --- GABINETE DO DIRETOR (ecrã; a lógica está em js/gabinete.js) ---
const NOME_CATEGORIA = {
    crise: 'Crise',
    reclamacao: 'Reclamação',
    orientacao: 'Orientação institucional',
    investimento: 'Investimento',
    equipa: 'Equipa',
};

// Só redesenha quando algo mudou, para não apagar um botão a meio de um clique durante o turno
let chaveGabinete = '';
function renderizarGabinete() {
    const caixa = document.getElementById('gabinete-caixa');
    if (!caixa) return;
    const pedidos = pedidosPendentes();
    const chave = JSON.stringify([
        state.turnCount,
        state.gabinete.caixa,
        state.modificadores,
        state.gabinete.historico.length,
        pedidos.map((p) => p.id),
        state.imprensa.noticias.length,
        state.imprensa.conferencia,
        state.carreira.prestigio,
        state.carreira.propostas.length,
        state.historias.diario.length,
        state.obras,
        state.rede.pedido,
        state.rede.vizinhos,
        state.budget, // os botões das obras dependem do saldo
        state.historias.diario[0]?.turno,
    ]);
    if (chave === chaveGabinete) return;
    chaveGabinete = chave;
    renderizarDesafios(); // objetivos de turno e desafios (js/desafios-ui.js)
    renderizarTutela(); // objetivos da época (js/tutela-ui.js)
    renderizarCarreira(); // carreira do diretor (js/carreira-ui.js)
    renderizarImprensa();
    renderizarHistorias(); // js/historias-ui.js
    renderizarObras(); // js/obras-ui.js
    renderizarRedeGabinete(); // js/rede-ui.js
    // Pedidos da equipa (moral, js/moral.js): resposta direta ao profissional
    document.getElementById('gabinete-pedidos').innerHTML = pedidos.map((p) => htmlPedido(p, true)).join('');
    caixa.innerHTML = '';
    if (!state.gabinete.caixa.length)
        caixa.innerHTML = '<p class="gabinete-vazio">Sem assuntos pendentes. Chegam novos no fim de cada turno.</p>';
    state.gabinete.caixa.forEach((a) => {
        const def = definicaoAssunto(a.id);
        if (!def) return;
        const restam = a.prazo - state.turnCount;
        const prazo = restam <= 1 ? 'decide até ao fim do próximo turno' : `decide nos próximos ${restam} turnos`;
        const item = document.createElement('div');
        item.className = `gabinete-assunto ${def.categoria}`;
        const opcoes = def.opcoes
            .map(
                (o, i) =>
                    `<button class="${o.omissao ? 'btn-secondary' : 'btn-success'}" onclick="decidirNoGabinete(${a.uid}, ${i})">${o.rotulo}${o.omissao ? ' (por omissão)' : ''}<small>${descreverEfeitos(o.efeitos)}</small></button>`,
            )
            .join('');
        item.innerHTML = `<h4>${def.titulo}</h4><div class="gabinete-meta">${NOME_CATEGORIA[def.categoria] || def.categoria} · chegou no turno ${a.chegada} · ${prazo}</div><p>${def.texto}</p><div class="gabinete-opcoes">${opcoes}</div>`;
        caixa.appendChild(item);
    });

    const efeitos = document.getElementById('gabinete-efeitos');
    efeitos.innerHTML = state.modificadores.length
        ? state.modificadores
              .map((m) => {
                  const titulo = nomeOrigem(m.origem);
                  return `<li>${descreverEfeitos({ modificadores: [m] })}${titulo ? ` · ${titulo}` : ''}</li>`;
              })
              .join('')
        : '<li class="gabinete-vazio">Nenhum efeito temporário ativo.</li>';

    const hist = document.getElementById('gabinete-historico');
    hist.innerHTML = state.gabinete.historico.length
        ? state.gabinete.historico
              .slice(0, 10)
              .map(
                  (h) =>
                      `<li>T${h.turno} · <strong>${h.titulo}</strong>: ${h.opcao}${h.automatico ? ' (prazo esgotado)' : ''}<br><small>${h.efeitos}</small></li>`,
              )
              .join('')
        : '<li class="gabinete-vazio">Ainda não tomaste decisões.</li>';
}

function decidirNoGabinete(uid, indice) {
    if (decidirAssunto(uid, indice)) {
        mostrarToast('🏛️ Decisão registada');
        recalcularCapacidades();
        atualizarUI();
    }
}

// --- ESCALAS E REFORÇOS (ecrã; a lógica está em js/escalas.js) ---
const NOME_ESTADO_ESCALA = { servico: '🟢 Serviço', folga: '🛌 Folga', baixa: '🤒 Baixa' };
const DIAS_SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

function renderizarEscala() {
    const tabela = document.getElementById('escala-tabela');
    if (!tabela) return;
    const bloqueado = state.shiftRunning;
    document.getElementById('escala-auto').checked = state.escalaAuto;
    const tarAuto = document.getElementById('tarefeiros-auto');
    if (tarAuto) tarAuto.checked = state.tarefeirosAuto;
    const horasBuraco = bloqueado ? 0 : Object.values(buracosDoTurno()).reduce((t, h) => t + h.length, 0);
    const buraco = horasBuraco
        ? state.tarefeirosAuto
            ? ` · inclui tarefeiros para ${horasBuraco} h sem ninguém`
            : ` · ⚠️ ${horasBuraco} h de sectores sem ninguém`
        : '';
    document.getElementById('escala-custo').innerText =
        `Salários previstos no próximo turno: €${custoPrevistoTurno().toLocaleString('pt-PT')}${buraco}${bloqueado ? ' · turno em curso: escala bloqueada' : ''}`;
    // Estratégias (os presets também as mudam)
    const selMed = document.getElementById('escala-medicos');
    if (selMed) selMed.value = state.strategyDoctors;
    const selEnf = document.getElementById('escala-enfermeiros');
    if (selEnf) selEnf.value = state.strategyNurses;

    // Presets: os fixos e os guardados pelo jogador
    const sel = document.getElementById('preset-escala');
    const escolhido = sel.value;
    const presets = listaPresetsEscala();
    const opcoes = presets.map((p) => `<option value="${p.id}">${p.fixo ? '' : '★ '}${p.nome}</option>`).join('');
    if (sel.dataset.opcoes !== opcoes) {
        // Só redesenha quando a lista muda, para não fechar o seletor aberto a meio do turno
        sel.innerHTML = opcoes;
        sel.dataset.opcoes = opcoes;
        if (presets.some((p) => p.id === escolhido)) sel.value = escolhido;
    }
    const atual = presets.find((p) => p.id === sel.value);
    setTxt('preset-desc', atual ? atual.desc : '');
    document.getElementById('btn-apagar-preset').hidden = !atual || atual.fixo;

    // Risco de baixa no fim do próximo turno (ou deste, se estiver a decorrer)
    const risco = riscoBaixaPrevisto();
    const riscoPorId = Object.fromEntries(risco.map((r) => [r.id, r]));
    setTxt(
        'risco-baixa-escala',
        risco.length
            ? `🤒 Risco de baixa no fim do ${bloqueado ? '' : 'próximo '}turno: ${risco.map((r) => `${r.nome} ${Math.round(r.risco * 100)}%`).join(' · ')}. Uma folga ou turnos rotativos baixam o risco.`
            : `✅ Ninguém em risco de baixa no fim do ${bloqueado ? '' : 'próximo '}turno.`,
    );

    const hoje = diaDoTurno();
    tabela.innerHTML = state.staff
        .map((p) => {
            const est = estadoEscala(p);
            const extra = !p.tarefeiro && emHorasExtra(p);
            const semana = p.tarefeiro
                ? `${p.horas.length} h neste turno`
                : (p.semana || ['', '', '', '', '', '', ''])
                      .map(
                          (c, d) =>
                              `<button class="escala-dia${d === hoje ? ' escala-hoje' : ''}${c ? '' : ' escala-folga'}" onclick="rodarTurnoUI(${p.id}, ${d})" ${bloqueado || est === 'baixa' ? 'disabled' : ''} title="${DIAS_SEMANA[d]}: ${c ? HORARIO.turnos[duracaoTurnoDe(p.role)][c].nome : 'folga'} (clica para mudar)">${c || '·'}</button>`,
                      )
                      .join('');
            let acao = '';
            if (p.tarefeiro)
                acao = `<button class="btn-secondary" onclick="dispensarTarefeiroUI(${p.id})" ${bloqueado ? 'disabled' : ''}>Dispensar</button>`;
            else if (est === 'servico')
                acao = `<button class="btn-secondary" onclick="mudarEscala(${p.id}, 'folga')" ${bloqueado ? 'disabled' : ''}>Dar folga</button>`;
            else if (est === 'folga')
                acao = `<button class="btn-success" onclick="mudarEscala(${p.id}, 'servico')" ${bloqueado ? 'disabled' : ''}>Pôr de serviço</button>`;
            const estado = p.tarefeiro
                ? '🧳 Tarefeiro (este turno)'
                : `${NOME_ESTADO_ESCALA[est]}${est === 'baixa' ? ` (${p.baixaTurnos} t.)` : ''}`;
            return `<tr><td>${p.name}<br><small>${p.role} · turnos de ${duracaoTurnoDe(p.role)} h · €${(p.salary / 12).toFixed(1)}/h</small></td><td>${estado}</td><td>${NOME_SECTOR_CURTO[p.assignedSector] || '—'}</td><td>${Math.round(p.fatigue)}%${riscoPorId[p.id] ? `<br><small style="color:var(--accent-rose);">→ ${riscoPorId[p.id].fadiga}% no fim · baixa ${Math.round(riscoPorId[p.id].risco * 100)}%</small>` : ''}</td><td>${semana}</td><td>${p.tarefeiro ? '—' : `<span style="color:${horasSemana(p) > HORARIO.horasContrato ? 'var(--accent-rose)' : 'inherit'};">${horasSemana(p)}/${HORARIO.horasContrato} h</span>${extra ? '<br><strong style="color:var(--accent-rose);">horas extra</strong>' : ''}`}</td><td>${acao}</td></tr>`;
        })
        .join('');
    renderizarCobertura();
    document.getElementById('escala-tarefeiros').innerHTML = Object.entries(TAREFEIRO.custo)
        .map(
            ([papel, custo]) =>
                `<button class="btn-warning" onclick="contratarTarefeiroUI('${papel}')" ${bloqueado ? 'disabled' : ''}>🧳 Tarefeiro ${papel} (€${custo}/turno)</button>`,
        )
        .join('');
}

// Cobertura da semana por sector: cada turno com quantas pessoas (vermelho = ninguém: tarefeiro ou vazio)
function renderizarCobertura() {
    const caixa = document.getElementById('escala-cobertura');
    if (!caixa) return;
    const cab = DIAS_SEMANA.map((d) => `<th>${d.slice(0, 3)}</th>`).join('');
    const linhas = Object.keys(SECTORS)
        .map((id) => {
            const { codigos, dias } = coberturaSemana(id);
            const slots = SECTORS[id].slots;
            const nomes = HORARIO.turnos[duracaoTurnoDe(SECTORS[id].papelReq)];
            const celulas = dias
                .map((dia) => {
                    const partes = codigos.map((c) => {
                        const n = dia[c];
                        const classe = n === 0 ? 'cob-vazio' : n >= slots ? 'cob-cheio' : 'cob-ok';
                        return `<span class="${classe}" title="${nomes[c].nome}: ${n}/${slots}">${c}${n}</span>`;
                    });
                    return `<td>${partes.join(' ')}</td>`;
                })
                .join('');
            return `<tr><td>${NOME_SECTOR_CURTO[id]}</td>${celulas}</tr>`;
        })
        .join('');
    const porCobrir = horasPorCobrirSemana();
    caixa.innerHTML = `<table class="ranking-table cobertura-tabela"><thead><tr><th>Cobertura</th>${cab}</tr></thead><tbody>${linhas}</tbody></table>
        <p class="previsao-turno">${porCobrir ? `${porCobrir} h de sector sem ninguém por semana: ${state.tarefeirosAuto ? 'os tarefeiros cobrem-nas (caro)' : 'ficam vazias'}. Contrata no Mercado e aloca para as cobrir.` : '✅ Todos os turnos da semana têm alguém.'}</p>`;
}

function rodarTurnoUI(id, dia) {
    const c = rodarTurnoSemana(id, dia);
    if (c === null) {
        mostrarToast(state.shiftRunning ? '⚠️ A escala só muda entre turnos.' : '⚠️ Sem turno possível nesse dia.');
        return;
    }
    const p = state.staff.find((s) => s.id === id);
    if (horasSemana(p) > HORARIO.horasContrato) {
        mostrarToast(`⏱️ ${p.name}: ${horasSemana(p)} h por semana (horas extra acima de ${HORARIO.horasContrato} h)`);
    }
    renderizarEscala();
    atualizarUI();
}

function gerarEscalaUI(nivel) {
    if (state.shiftRunning) {
        mostrarToast('⚠️ A escala só muda entre turnos.');
        return;
    }
    gerarEscala(nivel);
    mostrarToast(nivel === 'minimo' ? '🗓️ Escala mínima gerada: uma pessoa por turno' : '🗓️ Escala completa gerada');
    renderizarEscala();
    atualizarUI();
}

function aplicarPresetUI() {
    const id = document.getElementById('preset-escala').value;
    const r = aplicarPresetEscala(id);
    if (!r) {
        mostrarToast('⚠️ A escala só muda entre turnos.');
        return;
    }
    const nome = listaPresetsEscala().find((p) => p.id === id)?.nome;
    mostrarToast(`🗓️ ${nome}: ${r.deServico} de serviço, ${r.folga} de folga`);
    renderizarEscala();
    atualizarUI();
}

function guardarPresetUI() {
    const campo = document.getElementById('preset-nome');
    const p = guardarPresetEscala(campo.value);
    if (!p) {
        mostrarToast(
            state.shiftRunning
                ? '⚠️ Guarda a escala entre turnos.'
                : !campo.value.trim()
                  ? '⚠️ Dá um nome ao preset.'
                  : `⚠️ Já tens ${PRESETS_MAX} presets: apaga um primeiro.`,
        );
        return;
    }
    campo.value = '';
    document.getElementById('preset-escala').value = p.id;
    mostrarToast(`💾 Preset "${p.nome}" guardado`);
    renderizarEscala();
}

function apagarPresetUI() {
    if (apagarPresetEscala(document.getElementById('preset-escala').value)) {
        mostrarToast('🗑️ Preset apagado');
        renderizarEscala();
    }
}

function mudarEscala(id, novo) {
    if (definirEscala(id, novo)) {
        renderizarEscala();
        atualizarUI();
    } else
        mostrarToast(
            state.shiftRunning
                ? '⚠️ A escala só muda entre turnos.'
                : `⚠️ Não dá: ${HORARIO.horasMaximo} h por semana ou menos de ${HORARIO.descansoMinimo} h de descanso.`,
        );
}

function alternarEscalaAuto(ligada) {
    state.escalaAuto = ligada;
    mostrarToast(ligada ? '🗓️ Escala automática ligada (refaz-se no início de cada semana)' : '🗓️ Escala automática desligada');
}

function alternarTarefeirosAuto(ligada) {
    if (ligada && desafioDiaAberto()) {
        mostrarToast('🧳 No desafio do dia os tarefeiros não entram sozinhos: contrata os que precisares.');
        renderizarEscala();
        return;
    }
    state.tarefeirosAuto = ligada;
    mostrarToast(ligada ? '🧳 Tarefeiros automáticos ligados' : '🧳 Tarefeiros automáticos desligados: horas sem ninguém ficam vazias');
    renderizarEscala();
}

function contratarTarefeiroUI(papel) {
    const p = contratarTarefeiro(papel);
    if (!p) {
        mostrarToast('⚠️ Só se contratam tarefeiros entre turnos.');
        return;
    }
    mostrarToast(`🧳 ${p.name} contratado para o próximo turno (€${p.salary}) · ${NOME_SECTOR_CURTO[p.assignedSector] || 'sem sector'}`);
    renderizarEscala();
    atualizarUI();
}

function dispensarTarefeiroUI(id) {
    if (dispensarTarefeiro(id)) {
        renderizarEscala();
        atualizarUI();
    }
}
