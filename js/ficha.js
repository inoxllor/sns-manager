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
                <div class="ficha-sub">${p.escala === 'baixa' ? 'De baixa' : p.assignedSector ? `Sector: ${NOME_SECTOR_CURTO[p.assignedSector]}` : 'Sem sector'} · fadiga ${Math.round(p.fatigue)}%</div>
            </div>
            <div class="ficha-nota-global ${classeNota(notaGlobal(p))}" title="Média dos atributos">${notaGlobal(p)}</div>
        </div>
        <h2>Atributos</h2>
        ${htmlAtributos(p, true)}
        <p class="ficha-legenda">Referência ${ATRIBUTOS.referencia}: acima rende mais, abaixo rende menos. ${espera > 0 ? `Próxima formação daqui a ${espera} turno(s).` : 'Formação disponível (uma por semana).'}</p>
        <h2>Evolução</h2>
        <div class="ficha-linha"><span>Potencial por cumprir</span><strong>${estrelas} (${margem} ponto(s))</strong></div>
        <div class="ficha-linha"><span>Próximo ponto</span><span class="ficha-barra"><span style="width:${progresso}%"></span></span><span>${progresso}%</span></div>
        <p class="ficha-legenda">Cada ${ATRIBUTOS.horasPorPonto} h de serviço dão um ponto no atributo mais fraco, até ao potencial.</p>
        ${perks ? `<h2>Vantagens</h2><div class="ficha-perks">${perks}</div>` : ''}`;
}

function abrirFicha(id) {
    const p = state.staff.find((s) => s.id === id);
    if (!p || p.tarefeiro) return;
    fichaAbertaId = id;
    document.getElementById('ficha-conteudo').innerHTML = htmlFicha(p);
    const ov = document.getElementById('ficha-overlay');
    ov.hidden = false;
    ov.querySelector('.ficha-fechar').focus({ preventScroll: true });
}

function fecharFicha() {
    fichaAbertaId = null;
    document.getElementById('ficha-overlay').hidden = true;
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
