// --- OBRAS DO HOSPITAL (interface): cartão no Gabinete e sinal de obras nas salas ---
// O motor está em js/obras.js e os dados em data/obras.js.

function htmlObraEmCurso() {
    const c = state.obras.emCurso;
    if (!c) return '';
    const o = OBRAS_GRANDES[c.id];
    const feitos = c.total - c.faltam;
    const falta = c.faltam === 1 ? 'falta 1 turno' : `faltam ${c.faltam} turnos`;
    return `<div class="obra obra-em-curso"><h4>🚧 ${o.nome}</h4>
        <p>${falta}${c.atrasos ? ` · ${c.atrasos === 1 ? '1 atraso' : `${c.atrasos} atrasos`}` : ''}</p>
        ${htmlBarra(feitos, c.total, `${o.nome}: ${feitos} de ${c.total} turnos`)}
        <p class="ficha-legenda">Até lá: ${NOME_SECTOR_CURTO[o.sector]} com ${descreverObra(o.durante)}. Depois: ${descreverObra(o.depois)}.</p></div>`;
}

function htmlObraDisponivel(id) {
    const o = OBRAS_GRANDES[id];
    const botao = (modo) => {
        const { custo, turnos } = orcamentoObra(id, modo);
        const parado = state.obras.emCurso || state.budget < custo;
        return `<button type="button" class="${modo === 'normal' ? 'btn-success' : 'btn-secondary'}" onclick="iniciarObraUI('${id}', '${modo}')" ${parado ? 'disabled' : ''}>${OBRAS_HOSPITAL.modos[modo].nome}<small>€${custo.toLocaleString('pt-PT')} · ${turnos} turnos</small></button>`;
    };
    return `<div class="obra"><h4>${o.emoji} ${o.nome}</h4><p>${o.texto}</p>
        <p class="ficha-legenda">Durante a obra: ${descreverObra(o.durante)}. Depois: ${descreverObra(o.depois)}.</p>
        <div class="obra-botoes">${botao('normal')}${botao('acelerada')}</div></div>`;
}

function renderizarObras() {
    const { emCurso, feitas } = state.obras;
    const porFazer = Object.keys(OBRAS_GRANDES).filter((id) => !feitas.includes(id) && id !== emCurso?.id);
    desenharSeMudou(
        'gabinete-obras',
        `${htmlObraEmCurso()}
        ${
            feitas.length
                ? `<p class="ficha-legenda">✅ Feitas: ${feitas
                      .map((id) => OBRAS_GRANDES[id]?.nome)
                      .filter(Boolean)
                      .join(' · ')}</p>`
                : ''
        }
        ${porFazer.length ? `<details class="obras-lista" ${emCurso ? '' : 'open'}><summary>${emCurso ? 'Próximas obras (uma de cada vez)' : 'Escolher uma obra'}</summary>${porFazer.map(htmlObraDisponivel).join('')}</details>` : ''}
        <p class="ficha-legenda">Ao ritmo normal, a obra pode atrasar-se. Também de noite custa mais, acaba antes e não se atrasa.</p>`,
    );
}

function iniciarObraUI(id, modo) {
    const r = iniciarObra(id, modo);
    if (!r.ok) {
        const motivos = {
            turno_a_decorrer: 'As obras começam-se entre turnos.',
            outra_em_curso: 'Já há uma obra em curso.',
            saldo: 'Saldo insuficiente para a obra.',
        };
        mostrarToast(`⚠️ ${motivos[r.motivo] || 'Não foi possível começar a obra.'}`);
        return;
    }
    mostrarToast(`🚧 Começou a obra: ${OBRAS_GRANDES[id].nome}`);
    atualizarUI();
    document.getElementById('gabinete-obras').scrollIntoView({ block: 'nearest' });
}

// Linha "em obras" nos cartões das salas
function sinalizarObras() {
    const c = state.obras.emCurso;
    const sector = c && OBRAS_GRANDES[c.id]?.sector;
    SALAS.forEach((sala) => {
        const cartao = document.getElementById(`room-${sala}`);
        let linha = cartao.querySelector('.room-obra');
        if (sala !== sector) {
            linha?.remove();
            return;
        }
        if (!linha) {
            linha = document.createElement('div');
            linha.className = 'room-obra';
            cartao.appendChild(linha);
        }
        const texto = `🚧 Em obras: ${descreverObra(OBRAS_GRANDES[c.id].durante)} · ${c.faltam} ${c.faltam === 1 ? 'turno' : 'turnos'}`;
        if (linha.textContent !== texto) linha.textContent = texto;
    });
}

function htmlObraRelatorio(o) {
    if (!o) return '';
    if (o.concluida)
        return `<p class="rel-obra">🎀 <strong>Obra inaugurada:</strong> ${o.nome}. ${descreverObra(OBRAS_GRANDES[o.id].depois)}.</p>`;
    const falta = o.faltam === 1 ? 'falta 1 turno' : `faltam ${o.faltam} turnos`;
    return `<p class="rel-obra">🚧 ${o.nome}: ${falta}.${o.atraso ? ` Atrasou-se: ${o.atraso}.` : ''}</p>`;
}
