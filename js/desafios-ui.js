// --- OBJETIVOS DE TURNO E DESAFIOS (interface) ---
// Escolha do objetivo e andamento na Urgência (#objetivo-turno), cartão completo no Gabinete (#gabinete-desafios)
// e bloco do relatório. O motor está em js/desafios.js.

const formatarMeta = (id, v) => formatarObjetivo(OBJETIVOS_TURNO[id].unidade, v);

// Barra com texto: o valor lê-se sempre sem depender da cor nem da largura
function htmlBarra(valor, total, rotulo) {
    const pct = total ? Math.max(0, Math.min(100, Math.round((valor / total) * 100))) : 100;
    return `<span class="ficha-barra" role="progressbar" aria-label="${rotulo}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></span>`;
}

function escolherObjetivoUI(id) {
    const r = escolherObjetivoTurno(id);
    if (!r.ok) {
        mostrarToast('⏳ O objetivo escolhe-se antes de iniciar o turno.');
        return;
    }
    // Quem estava num dos cartões (Urgência ou Gabinete) continua com o foco no botão que escolheu
    const origem = document.activeElement?.closest('#objetivo-turno, #gabinete-desafios')?.id;
    atualizarUI();
    if (origem) document.querySelector(`#${origem} [data-objetivo="${id}"]`)?.focus({ preventScroll: true });
}

function htmlEscolhaObjetivo() {
    const propostas = objetivosDoTurno();
    if (!propostas.length) return '<p class="ficha-legenda">Os objetivos de turno começam no próximo turno.</p>';
    const ativo = objetivoAtivo();
    if (state.shiftRunning) {
        const o = OBJETIVOS_TURNO[ativo.id];
        const v = valorAoVivo(ativo.id);
        const ok = objetivoCumprido(ativo.id, ativo.meta, v);
        const estado =
            ok === null ? 'conta no fecho do turno' : `agora ${formatarMeta(ativo.id, v)} · ${ok ? '✅ no bom caminho' : '⚠️ em risco'}`;
        return `<p class="objetivo-ativo">${o.emoji} <strong>${o.texto(ativo.meta)}</strong><small>${estado}</small></p>`;
    }
    const escolhido = state.desafios.escolha;
    return `<div class="objetivo-opcoes" role="group" aria-label="Escolher o objetivo do turno">${propostas
        .map((p) => {
            const o = OBJETIVOS_TURNO[p.id];
            const sel = p.id === escolhido;
            return `<button type="button" class="objetivo-opcao" data-objetivo="${p.id}" aria-pressed="${sel}" onclick="escolherObjetivoUI('${p.id}')">
                <span>${sel ? '✔' : o.emoji} ${o.texto(p.meta)}</span><small>${o.dica}</small></button>`;
        })
        .join('')}</div>
        <p class="ficha-legenda">${
            escolhido
                ? `Cumprido: +${DESAFIOS.pontosObjetivo} pontos de reconhecimento. Falhado: −${Math.abs(DESAFIOS.pontosFalhado)}.`
                : `Escolhe um. Sem escolha conta o primeiro: +${DESAFIOS.pontosObjetivo} se cumprires, sem perda se falhares.`
        }</p>`;
}

function htmlDesafio(x) {
    const d = state.desafios;
    const etapa = d.etapas[x.id] || 0;
    const seguidos = d.sequencias[x.id] || 0;
    const completo = etapa >= x.etapas.length;
    const alvo = x.etapas[Math.min(etapa, x.etapas.length - 1)];
    const texto = completo ? 'Completo' : `${NOME_ETAPA[etapa]}: ${Math.min(seguidos, alvo)} de ${alvo} turnos seguidos`;
    return `<li><div><span>${x.emoji} ${x.nome}</span><small>${texto}</small></div>${htmlBarra(completo ? 1 : seguidos, completo ? 1 : alvo, `${x.nome}: ${texto}`)}</li>`;
}

function htmlNivel() {
    const d = state.desafios;
    const nivel = NIVEIS_RECONHECIMENTO[d.nivel];
    const prox = NIVEIS_RECONHECIMENTO[d.nivel + 1];
    const texto = prox ? `${d.pontos} de ${prox.pontos} pontos para ${prox.nome}` : `${d.pontos} pontos: nível máximo`;
    return `<div class="desafio-nivel"><strong>${nivel.emoji} ${nivel.nome}</strong><small>${texto}</small>${htmlBarra(
        prox ? d.pontos - nivel.pontos : 1,
        prox ? prox.pontos - nivel.pontos : 1,
        `Reconhecimento: ${texto}`,
    )}</div>`;
}

// Sistemas que se abrem com turnos seguidos sem mortes na Reanimação (PROGRESSAO, js/regras.js)
function htmlDesbloqueios() {
    const feitos = state.progressao.turnosSeguros;
    return Object.entries(PROGRESSAO.desbloqueios)
        .map(([id, n]) => {
            const aberto = sistemaDesbloqueado(id);
            const texto = aberto ? 'Disponível' : `${Math.min(feitos, n)} de ${n} turnos seguros`;
            return `<li><div><span>${aberto ? '🔓' : '🔒'} ${NOME_SISTEMA[id]}</span><small>${texto}</small></div>${aberto ? '' : htmlBarra(feitos, n, `${NOME_SISTEMA[id]}: ${texto}`)}</li>`;
        })
        .join('');
}

const htmlDesenhado = {};
function desenharSeMudou(id, html) {
    const el = document.getElementById(id);
    if (!el || (htmlDesenhado[id] === html && el.childElementCount)) return;
    htmlDesenhado[id] = html;
    el.innerHTML = html;
}

function renderizarObjetivoTurno() {
    desenharSeMudou('objetivo-turno', htmlEscolhaObjetivo());
}

function renderizarDesafios() {
    const porAbrir = DESAFIOS_HOSPITAL.filter((x) => x.desde > state.desafios.nivel);
    desenharSeMudou(
        'gabinete-desafios',
        `${htmlNivel()}
        <h4 class="carreira-titulo">Próximo turno</h4>${htmlEscolhaObjetivo()}
        <h4 class="carreira-titulo">Desafios</h4><ul class="desafios-lista">${desafiosDisponiveis().map(htmlDesafio).join('')}</ul>
        ${porAbrir.length ? `<p class="ficha-legenda">🔒 ${porAbrir.map((x) => `${x.nome} (${NIVEIS_RECONHECIMENTO[x.desde].nome})`).join(' · ')}</p>` : ''}
        <h4 class="carreira-titulo">Sistemas a desbloquear</h4><ul class="desafios-lista">${htmlDesbloqueios()}</ul>
        <p class="ficha-legenda">Um turno com muito mais doentes ou acidentes do que o previsto não quebra sequências nem tira pontos. Subir de nível dá +${DESAFIOS.confiancaPorNivel} de confiança da tutela.</p>`,
    );
}

// Relatório: o que aconteceu ao objetivo, aos desafios e ao reconhecimento
function htmlDesafiosRelatorio(f) {
    if (!f) return '';
    const linhas = [];
    const o = f.objetivo;
    if (o) {
        const nome = OBJETIVOS_TURNO[o.id].texto(o.meta);
        const valor = formatarMeta(o.id, o.valor);
        if (o.cumprido) linhas.push(`✅ <strong>Objetivo cumprido:</strong> ${nome} (${valor}) · +${o.pontos} pontos`);
        else if (o.anulado)
            linhas.push(
                `➖ <strong>Objetivo sem efeito:</strong> ${nome} · ${o.cumprido === null ? 'sem dados no turno' : 'procura fora do previsto'}`,
            );
        else
            linhas.push(
                `❌ <strong>Objetivo falhado:</strong> ${nome} (${valor}) · ${o.pontos ? `−${Math.abs(o.pontos)} ponto` : 'sem perda de pontos'}`,
            );
    }
    const def = (id) => DESAFIOS_HOSPITAL.find((x) => x.id === id);
    for (const e of f.etapas) linhas.push(`🎖️ Desafio ${def(e.id).nome}, ${NOME_ETAPA[e.etapa]} · +${DESAFIOS.pontosEtapa[e.etapa]} pontos`);
    for (const q of f.quebradas) linhas.push(`💔 Acabou a sequência ${def(q.id).nome} (${q.turnos} turnos)`);
    if (f.nivelNovo !== null)
        linhas.push(`${NIVEIS_RECONHECIMENTO[f.nivelNovo].emoji} <strong>Novo nível: ${NIVEIS_RECONHECIMENTO[f.nivelNovo].nome}</strong>`);
    return linhas.length ? `<ul class="rel-desafios">${linhas.map((l) => `<li>${l}</li>`).join('')}</ul>` : '';
}
