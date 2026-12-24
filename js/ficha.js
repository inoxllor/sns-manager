// --- FICHA DO PROFISSIONAL (interface): atributos, evolução e formação ---
// O motor está em js/profissionais.js; aqui só se desenha e se chamam as ações.
let fichaAbertaId = null;

const NOME_PAPEL = { medico: 'Médico', enfermeiro: 'Enfermeiro', tecnico: 'Técnico', auxiliar: 'Auxiliar' };

// Cor de uma nota de 1 a 20 (como nos jogos de gestão de futebol)
function classeNota(v) {
    if (v >= 16) return 'nota-alta';
    if (v >= 11) return 'nota-media';
    return 'nota-baixa';
}

function htmlAtributos(p, comFormacao) {
    const espera = comFormacao ? turnosAteFormacao(p) : 0;
    return ATRIBUTOS.lista
        .map((nome) => {
            const v = atributo(p, nome);
            const custo = custoFormacao(p, nome);
            const botao = comFormacao
                ? `<button class="btn-secondary btn-mini" onclick="formarUI(${p.id}, '${nome}')" ${v >= ATRIBUTOS.max || espera > 0 || state.budget < custo ? 'disabled' : ''} title="Formação: +1 ponto">🎓 €${custo.toLocaleString('pt-PT')}</button>`
                : '';
            return `<div class="ficha-atributo" title="${ATRIBUTOS.descricao[nome]}">
                <span class="ficha-atr-nome">${ATRIBUTOS.nomes[nome]}</span>
                <span class="ficha-barra"><span style="width:${(v / ATRIBUTOS.max) * 100}%"></span></span>
                <span class="ficha-nota ${classeNota(v)}">${v}</span>${botao}
            </div>`;
        })
        .join('');
}

function htmlFicha(p) {
    garantirAtributos(p);
    const soma = somaAtributos(p);
    const margem = Math.max(0, p.potencial - soma);
    const estrelas = margem >= 7 ? '★★★' : margem >= 3 ? '★★' : margem > 0 ? '★' : '—';
    const progresso = Math.round(((p.progresso || 0) / ATRIBUTOS.horasPorPonto) * 100);
    const espera = turnosAteFormacao(p);
    const perks = (p.perks || [])
        .map((id) => PERKS[id])
        .filter(Boolean)
        .map((k) => `<span class="ficha-perk" title="${k.desc}">${k.emoji} ${k.nome}</span>`)
        .join('');
    return `
        <div class="ficha-cabecalho">
            <div class="pixel-avatar ficha-avatar">${gerarPixelAvatarSVG(p.avatarIdx, p.role)}</div>
            <div>
                <h1 id="ficha-titulo">${p.name}</h1>
                <div class="ficha-sub">${NOME_PAPEL[p.role] || p.role} · ${p.spec} · experiência ${p.exp}% · €${p.salary}/turno</div>
                <div class="ficha-sub">${p.interno ? `Interno(a): acaba o internato daqui a ${Math.max(0, p.internatoAte - state.turnCount)} turno(s) · ` : ''}${turnosAteFimContrato(p) === null ? 'Contrato sem termo' : `Contrato a termo: acaba daqui a ${turnosAteFimContrato(p)} turno(s)`}</div>
                <div class="ficha-sub">${p.escala === 'baixa' ? 'De baixa' : p.assignedSector ? `Sector: ${NOME_SECTOR_CURTO[p.assignedSector]}` : 'Sem sector'} · fadiga ${Math.round(p.fatigue)}%</div>
            </div>
            <div class="ficha-nota-global ${classeNota(notaGlobal(p))}" title="Média dos atributos">${notaGlobal(p)}</div>
        </div>
        <h2>Atributos</h2>
        ${htmlAtributos(p, true)}
        <p class="ficha-legenda">Referência ${ATRIBUTOS.referencia}: acima rende mais, abaixo rende menos. ${espera > 0 ? `Próxima formação daqui a ${espera} turno(s).` : 'Formação disponível (uma por semana).'}</p>
        ${htmlMoral(p)}
        <h2>Evolução</h2>
        <div class="ficha-linha"><span>Potencial por cumprir</span><strong>${estrelas} (${margem} ponto(s))</strong></div>
        <div class="ficha-linha"><span>Próximo ponto</span><span class="ficha-barra"><span style="width:${progresso}%"></span></span><span>${progresso}%</span></div>
        <p class="ficha-legenda">Cada ${ATRIBUTOS.horasPorPonto} h de serviço dão um ponto no atributo mais fraco, até ao potencial.</p>
        ${perks ? `<h2>Vantagens</h2><div class="ficha-perks">${perks}</div>` : ''}`;
}

// Moral: cor e texto
function rotuloMoral(m) {
    if (m >= 75) return { classe: 'nota-alta', texto: 'Motivado(a)' };
    if (m >= MORAL.pedidoLimiar) return { classe: 'nota-media', texto: 'Satisfeito(a)' };
    if (m >= MORAL.saidaLimiar) return { classe: 'nota-baixa', texto: 'Desmotivado(a)' };
    return { classe: 'nota-baixa', texto: 'A pensar em sair' };
}
// Pedido ao diretor com as 3 respostas (ficha e gabinete)
function htmlPedido(p, comNome) {
    if (!p.pedido) return '';
    const def = PEDIDOS_PESSOAL[p.pedido.tipo];
    const restam = p.pedido.prazo - state.turnCount;
    const nome = comNome ? ` · <a href="#" onclick="abrirFicha(${p.id}); return false;">ver ficha</a>` : '';
    return `<div class="gabinete-assunto pedido-pessoal">
        <h4>${def.emoji} ${def.titulo}</h4>
        <div class="gabinete-meta">moral ${moralDe(p)} · responde em ${restam} turno(s), senão conta como recusa${nome}</div>
        <p>${textoPedido(p)}</p>
        <div class="gabinete-opcoes">
            <button class="btn-success" onclick="responderPedidoUI(${p.id}, 'aceitar')">${def.aceitar}<small>moral +${MORAL.efeitos.aceitar}</small></button>
            <button class="btn-secondary" onclick="responderPedidoUI(${p.id}, 'conversar')">Conversar<small>pode correr bem (+${MORAL.efeitos.conversarBem}) ou mal (${MORAL.efeitos.conversarMal})</small></button>
            <button class="btn-secondary" onclick="responderPedidoUI(${p.id}, 'recusar')">Recusar<small>moral ${MORAL.efeitos.recusar}</small></button>
        </div>
    </div>`;
}
function htmlMoral(p) {
    const m = moralDe(p);
    const r = rotuloMoral(m);
    const { motivos } = alvoMoral(p, { mortes: state.turno.criticosPerdidos, reputacao: state.reputation });
    const espera = turnosAteConversa(p);
    return `<h2>Moral</h2>
        <div class="ficha-linha"><span>${r.texto}</span><span class="ficha-barra"><span style="width:${m}%"></span></span><span class="ficha-nota ${r.classe}">${m}</span></div>
        <p class="ficha-legenda">${motivos.length ? `Preocupa-o(a): ${motivos.join(', ')}.` : 'Sem queixas de momento.'} Salário €${p.salary}; o mercado paga €${valorMercado(p)}.</p>
        ${htmlPedido(p, false)}
        <div class="ficha-acoes"><button class="btn-secondary btn-mini" onclick="elogiarUI(${p.id})" ${espera > 0 ? 'disabled' : ''}>👏 Elogiar o trabalho (+${MORAL.efeitos.elogio})</button>${espera > 0 ? `<span class="ficha-legenda">Nova conversa daqui a ${espera} turno(s).</span>` : ''}</div>`;
}

function abrirFicha(id) {
    const p = state.staff.find((s) => s.id === id);
    if (!p || p.tarefeiro) return;
    fichaAbertaId = id;
    pausarPorJanela();
    document.getElementById('ficha-conteudo').innerHTML = htmlFicha(p);
    const ov = document.getElementById('ficha-overlay');
    ov.hidden = false;
    ov.querySelector('.ficha-fechar').focus({ preventScroll: true });
}

function fecharFicha() {
    fichaAbertaId = null;
    document.getElementById('ficha-overlay').hidden = true;
    reagirIndicadores();
    retomarDaJanela();
    devolverFoco();
}

function formarUI(id, nome) {
    const r = formarProfissional(id, nome);
    if (!r.ok) {
        const motivos = {
            recente: 'Só uma formação por semana para cada profissional.',
            orcamento: 'Orçamento insuficiente.',
            maximo: 'Já está no máximo.',
        };
        mostrarToast(motivos[r.motivo] || 'Não foi possível fazer a formação.');
        return;
    }
    mostrarToast(`🎓 Formação concluída (€${r.custo.toLocaleString('pt-PT')}).`);
    abrirFicha(id);
    atualizarUI();
}

function responderPedidoUI(id, resposta) {
    const r = responderPedido(id, resposta);
    if (!r.ok) {
        mostrarToast(r.motivo === 'lotacao' ? 'O sector está cheio nessas horas: tenta entre turnos.' : 'Não foi possível responder.');
        return;
    }
    const p = state.staff.find((s) => s.id === id);
    if (resposta === 'conversar') mostrarToast(r.correuBem ? '🤝 A conversa correu bem.' : '😕 A conversa correu mal.');
    else mostrarToast(resposta === 'aceitar' ? '✅ Pedido aceite.' : '❌ Pedido recusado.');
    if (fichaAbertaId === id && p) abrirFicha(id);
    atualizarUI();
}

function elogiarUI(id) {
    if (!elogiarProfissional(id).ok) return;
    mostrarToast('👏 Elogio feito: a moral subiu.');
    abrirFicha(id);
    atualizarUI();
}

// --- MERCADO: atributos aproximados, olheiros e negociação (motor em js/mercado.js) ---
function htmlAtributosCandidato(c) {
    const linhas = ATRIBUTOS.lista
        .map((nome) => {
            const [min, max] = intervaloAtributo(c, nome);
            const texto = min === max ? `${min}` : `${min}–${max}`;
            return `<div class="ficha-atributo" title="${ATRIBUTOS.descricao[nome]}">
                <span class="ficha-atr-nome">${ATRIBUTOS.nomes[nome]}</span>
                <span class="ficha-barra intervalo"><span style="margin-left:${((min - 1) / ATRIBUTOS.max) * 100}%; width:${((max - min + 1) / ATRIBUTOS.max) * 100}%"></span></span>
                <span class="ficha-nota ${classeNota(Math.round((min + max) / 2))}">${texto}</span>
            </div>`;
        })
        .join('');
    const margem = Math.max(0, (c.potencial || 0) - somaAtributos(c));
    const potencial = !sistemaDesbloqueado('olheiros')
        ? `🔒 Olheiros desbloqueiam após ${PROGRESSAO.desbloqueios.olheiros} turnos consecutivos sem mortes na Reanimação (${state.progressao.turnosSeguros}/${PROGRESSAO.desbloqueios.olheiros}).`
        : c.observado
          ? `Potencial: ${margem >= 7 ? '★★★' : margem >= 3 ? '★★' : margem > 0 ? '★' : '—'} (${margem} ponto(s) por ganhar)`
          : `<button class="btn-secondary btn-mini" onclick="observarUI(${c.id})" ${state.budget < OLHEIROS.custo ? 'disabled' : ''}>🔍 Mandar observar (€${OLHEIROS.custo})</button> revela os atributos e o potencial`;
    return `${linhas}<div class="ficha-legenda">${potencial}</div>`;
}

function htmlNegociacao(c, custo) {
    const rivais = rivaisInteressados(c);
    const opcoes = Object.entries(NEGOCIACAO.contratos)
        .map(
            ([id, t]) =>
                `<option value="${id}" ${id === 'efetivo' ? 'selected' : ''}>${t.nome} (pede €${salarioPedidoContrato(c, id)})</option>`,
        )
        .join('');
    return `<div class="market-contract">${rivais.length ? `🏥 Também interessa a: ${rivais.join(', ')}<br>` : ''}Integração: <strong>€${custo.toLocaleString('pt-PT')}</strong>${c.rejeicoes ? ` · já recusou ${c.rejeicoes} proposta(s)` : ''}</div>
        <div class="negociacao" id="neg-${c.id}">
            <label>Contrato <select onchange="atualizarNegociacao(${c.id}, true)" class="neg-contrato">${opcoes}</select></label>
            <label>Salário/turno € <input type="number" class="neg-salario" min="1" step="5" value="${salarioPedidoContrato(c, 'efetivo')}" oninput="atualizarNegociacao(${c.id})"></label>
            <span class="neg-prob"></span>
        </div>
        <button class="btn-success" onclick="proporContrato(${c.id})" ${state.budget < custo ? 'disabled' : ''}>🤝 Propor contrato</button>`;
}

function lerProposta(id) {
    const el = document.getElementById(`neg-${id}`);
    if (!el) return null;
    return { contrato: el.querySelector('.neg-contrato').value, salario: Number(el.querySelector('.neg-salario').value) };
}

// Ao mudar o contrato, o salário sugerido passa a ser o pedido; mostra a probabilidade de aceitar
function atualizarNegociacao(id, mudouContrato) {
    const c = state.market.find((m) => m.id === id);
    const el = document.getElementById(`neg-${id}`);
    if (!c || !el) return;
    const proposta = lerProposta(id);
    if (mudouContrato) {
        proposta.salario = salarioPedidoContrato(c, proposta.contrato);
        el.querySelector('.neg-salario').value = proposta.salario;
    }
    const p = probabilidadeAceitar(c, proposta);
    el.querySelector('.neg-prob').textContent = `Hipótese de aceitar: ${Math.round(p * 100)}%`;
}

function observarUI(id) {
    const r = observarCandidato(id);
    if (!r.ok) {
        mostrarToast(r.motivo === 'orcamento_insuficiente' ? '⚠️ Orçamento insuficiente.' : '⚠️ Não foi possível observar.');
        return;
    }
    mostrarToast(`🔍 Relatório do recrutador recebido (€${r.custo}).`);
    renderizarMercado();
    atualizarUI();
}

function proporContrato(id) {
    const proposta = lerProposta(id);
    const r = negociarContratacao(id, proposta);
    if (!r.ok) {
        const motivos = {
            orcamento_insuficiente: '⚠️ Saldo insuficiente para recrutamento e integração!',
            candidato_indisponivel: '⚠️ Este candidato já não está disponível.',
            proposta_invalida: '⚠️ Proposta inválida.',
        };
        mostrarToast(motivos[r.motivo] || '⚠️ Os dados deste candidato são inválidos.');
        return;
    }
    if (!r.aceite) {
        mostrarToast(
            r.desistiu ? '🚪 O candidato desistiu das negociações.' : '❌ Proposta recusada. Pode tentar de novo, mas fica mais exigente.',
        );
        renderizarMercado();
        return;
    }
    const contrato = NEGOCIACAO.contratos[proposta.contrato].nome.toLowerCase();
    mostrarToast(`🤝 ${r.profissional.name} contratado(a): €${proposta.salario}/turno, ${contrato}.`);
    logConsole(`🤝 Novo profissional: ${r.profissional.name} (${r.profissional.role}), contrato ${contrato}.`, 'success');
    renderizarMercado();
    atualizarUI();
}

// --- INTERNATO (motor em js/internos.js) ---
function renderizarInternato() {
    const lista = document.getElementById('internato-lista');
    if (!lista) return;
    const t = state.internato;
    const falta = Math.max(0, t.proximoConcurso - state.turnCount);
    if (!sistemaDesbloqueado('internato')) {
        setTxt(
            'internato-resumo',
            `Desbloqueia após ${PROGRESSAO.desbloqueios.internato} turnos seguros (${state.progressao.turnosSeguros}/${PROGRESSAO.desbloqueios.internato})`,
        );
        lista.innerHTML = '<p class="gabinete-vazio">🔒 Mantém a Reanimação sem mortes para abrir o internato médico.</p>';
        return;
    }
    setTxt('internato-resumo', `Próximo concurso daqui a ${falta} turno(s) · internato de ${INTERNATO.semanas} semanas`);
    lista.innerHTML = t.vagas.length
        ? t.vagas
              .map(
                  (c) => `<div class="staff-card market-candidate">
            <div class="pixel-avatar">${gerarPixelAvatarSVG(c.avatarIdx, c.role)}</div>
            <div class="staff-info">
                <div class="staff-header"><span>${c.name}</span><span>€${c.salary}/turno</span></div>
                <div class="staff-stats"><span>Interno(a) de ${c.spec}</span><span>Experiência: ${c.exp}%</span></div>
                <div class="market-atributos">${htmlAtributos(c, false)}</div>
                <div class="ficha-legenda">Potencial: ${'★'.repeat(Math.min(3, Math.ceil((c.potencial - somaAtributos(c)) / 7)))} (${c.potencial - somaAtributos(c)} pontos por ganhar). Evolui ao dobro da velocidade; precisa de um especialista no sector (sem tutor rende ${Math.round(INTERNATO.semTutor * 100)}%).</div>
                <button class="btn-success" onclick="aceitarInternoUI(${c.id})" ${state.budget < INTERNATO.custoIntegracao ? 'disabled' : ''}>🎓 Aceitar (€${INTERNATO.custoIntegracao})</button>
            </div>
        </div>`,
              )
              .join('')
        : '<p class="gabinete-vazio">Sem internos à espera. O próximo concurso coloca novos internos no fim de um turno.</p>';
}

function aceitarInternoUI(id) {
    const r = aceitarInterno(id);
    if (!r.ok) {
        mostrarToast(r.motivo === 'orcamento_insuficiente' ? '⚠️ Orçamento insuficiente.' : '⚠️ Este interno já não está disponível.');
        return;
    }
    mostrarToast(`🎓 ${r.profissional.name} entrou no internato. Aloca-o(a) a um sector com um especialista.`);
    logConsole(`🎓 ${r.profissional.name} começou o internato de ${r.profissional.spec}.`, 'success');
    renderizarMercado();
    atualizarUI();
}
