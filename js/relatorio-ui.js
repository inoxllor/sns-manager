// --- RELATÓRIO DE FECHO DE TURNO (ecrã) ---
// Quatro camadas: resumo sempre à vista e, a pedido, desempenho clínico, gestão e análise detalhada.
// Os dados e as causas vêm de js/relatorio.js. Etiquetas: "medido", "estimativa" e "provável".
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
    if (r.cenario?.id === 'dia' && !r.desafioDia) {
        const resultado = resultadoDoDia(r);
        r.desafioDia = { resultado, registo: registarDesafioDoDia(state.cenario.data, resultado) };
    }
    // Medalhas (js/conquistas.js): depois do desafio do dia, que também conta para elas
    if (!r.conquistas) {
        r.conquistas = registarConquistas(r);
        if (r.conquistas.length) tocarSom('medalha');
        for (const c of r.conquistas) logConsole(`🏅 Medalha nova: ${c.nome}. ${c.frase}`, 'success');
    }
    if (r.desafioDia) {
        abrirRelatorio();
        return;
    }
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
    else for (const c of r.conquistas) mostrarToast(`🏅 ${c.nome}: ${c.frase}`);
}

function abrirRelatorio() {
    if (!ultimoRelatorio) return;
    pausarPorJanela();
    document.getElementById('toast-container').replaceChildren(); // os avisos do turno tapavam os botões do relatório
    document.getElementById('relatorio-conteudo').innerHTML = htmlRelatorio(ultimoRelatorio);
    document.getElementById('chk-relatorio-auto').checked = relatorioAuto();
    const ov = document.getElementById('relatorio-overlay');
    ov.hidden = false;
    ov.querySelector('.btn-success').focus({ preventScroll: true });
    ov.querySelector('.relatorio-card').scrollTop = 0;
}

function fecharRelatorio() {
    document.getElementById('relatorio-overlay').hidden = true;
    if (desafioDiaAberto() && state.cenario.terminado) {
        sairDoDesafioDoDia();
        return;
    }
    reagirIndicadores();
    retomarDaJanela();
    devolverFoco();
}

const euros = (v) => `${v < 0 ? '−' : ''}€${Math.abs(Math.round(v)).toLocaleString('pt-PT')}`;

// Diferença face ao habitual. melhor: 'mais' (subir é bom), 'menos' (descer é bom) ou null (neutro)
function htmlVariacao(delta, melhor, formato = (v) => v.toLocaleString('pt-PT')) {
    if (delta === null || delta === undefined) return '<td class="rel-var">—</td>';
    if (delta === 0) return '<td class="rel-var">=</td>';
    const bom = melhor === null ? null : delta > 0 === (melhor === 'mais');
    const classe = bom === null ? '' : bom ? 'rel-bom' : 'rel-mau';
    return `<td class="rel-var ${classe}">${delta > 0 ? '+' : '−'}${formato(Math.abs(delta))}</td>`;
}

function htmlMcdtResumo(mcdt, turno) {
    if (!mcdt) return '';
    const pendentes = mcdt.emFila + mcdt.emCurso;
    const totalResultados = mcdt.resultados.laboratorio + mcdt.resultados.imagem;
    return `
        <section class="rel-mcdt">
            <h3>🔬 Exames (MCDT) ${ETIQUETA_DADO.medido}</h3>
            <ul class="rel-factos">
                <li>${turno?.concluidos == null ? '' : `<strong>${turno.concluidos}</strong> feitos neste turno · `}<strong>${pendentes}</strong> por acabar (${mcdt.emFila} em fila, ${mcdt.emCurso} a decorrer).</li>
                <li><strong>${mcdt.atrasados}</strong> com atraso no fecho · maior espera do turno: ${turno?.esperaMax ?? mcdt.maiorEspera} min.</li>
                <li><strong>${totalResultados}</strong> resultados prontos a usar: ${mcdt.resultados.laboratorio} de análises e ${mcdt.resultados.imagem} de imagiologia.</li>
                ${turno?.pctSemEquipa ? `<li>Sem técnico ${turno.pctSemEquipa}% do turno.</li>` : ''}
            </ul>
            <small>Os atrasos são indicadores operacionais e não significam, por si só, dano clínico.</small>
        </section>`;
}

// --- PEÇAS DO RELATÓRIO ---
const ETIQUETA_DADO = {
    medido: '<span class="rel-dado">medido</span>',
    estimativa: '<span class="rel-dado rel-dado-est">estimativa</span>',
    provavel: '<span class="rel-dado rel-dado-est">provável</span>',
};
const RESULTADO_TURNO = {
    bom: { emoji: '✅', titulo: 'Bom turno', classe: 'rel-bom' },
    razoavel: { emoji: '🟡', titulo: 'Turno razoável', classe: 'rel-medio' },
    dificil: { emoji: '🔴', titulo: 'Turno difícil', classe: 'rel-mau' },
};
const COR_SALA = { triagem: '🚨', reanima: '🔴', laranja: '🟠', amarelo: '🟡', verde: '🟢' };
const nomeComCor = (id) => `${COR_SALA[id]} ${NOME_SECTOR_CURTO[id]}`;
const relMin = (t) => (t === null || t === undefined ? '—' : `${Math.round(t)} min`);
const relNum = (v) => (v === null || v === undefined ? '—' : v.toLocaleString('pt-PT', { maximumFractionDigits: 1 }));
const plural = (n, um, varios) => `${relNum(n)} ${n === 1 ? um : varios}`;

const relCamada = (id, titulo, resumo, corpo) =>
    `<details class="rel-camada" data-camada="${id}"><summary><span>${titulo}</span><small>${resumo}</small></summary><div class="rel-camada-corpo">${corpo}</div></details>`;
const relTabela = (titulo, cabecalho, linhas, classe = '') =>
    `<table class="rel-tabela ${classe}"><caption>${titulo}</caption>${cabecalho ? `<thead><tr>${cabecalho.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>` : ''}<tbody>${linhas}</tbody></table>`;

function htmlGargaloRelatorio(g) {
    if (!g) return '<p><strong>Sem gargalo.</strong> Nenhum sector travou a urgência neste turno.</p>';
    const causa = g.causas[0];
    return `<p><strong class="${g.grave ? 'rel-mau' : 'rel-medio'}">${nomeComCor(g.id)}</strong> foi onde a urgência mais travou.
        ${causa ? `${causa.texto} ${ETIQUETA_DADO[causa.certeza]}` : 'Os dados do turno não apontam uma causa única.'}</p>
        ${causa ? `<p class="rel-conselho">👉 ${causa.conselho}</p>` : ''}`;
}

// Camada 1: o que é preciso saber em dez segundos
function htmlResumoExecutivo(r, hab) {
    const a = r.analise;
    const ind = r.indicadores;
    const res = RESULTADO_TURNO[a.resultado];
    const e = a.eficiencia;
    const cumpridas = a.metas.filter((m) => m.cumprido).length;
    const dif = hab?.media.saldo;
    const objetivos = r.tutela?.fimDeEpoca ? null : objetivosTutela();
    return `<section class="rel-resumo" aria-label="Resumo do turno">
        <div class="rel-veredicto"><h2 class="${res.classe}">${res.emoji} ${res.titulo}</h2>
            <span>${cumpridas} de ${a.metas.length} metas do turno cumpridas</span></div>
        <ul class="rel-metas">${a.metas
            .map(
                (m) =>
                    `<li class="${m.cumprido ? 'obj-ok' : 'obj-mau'}"><span aria-hidden="true">${m.cumprido ? '✅' : '❌'}</span><span>${m.nome}<small>${m.cumprido ? 'cumprida' : 'falhada'} · ${m.valor ?? euros(r.saldoTurno)}</small></span></li>`,
            )
            .join('')}</ul>
        <div class="rel-cartoes">
            <div class="rel-cartao"><h3>Segurança dos doentes</h3>
                <p><strong class="${ind.criticosPerdidos ? 'rel-mau' : 'rel-bom'}">${plural(ind.criticosPerdidos, 'morte', 'mortes')}</strong> · <strong>${plural(ind.erros, 'evento adverso', 'eventos adversos')}</strong></p>
                <small>${ind.criticosPerdidos || ind.erros ? 'Onde aconteceram: ver Desempenho clínico.' : 'Nenhum doente prejudicado.'}</small></div>
            <div class="rel-cartao rel-cartao-gargalo"><h3>Principal gargalo</h3>${htmlGargaloRelatorio(a.gargalo)}</div>
            <div class="rel-cartao"><h3>Contas</h3>
                <p><strong class="${r.saldoTurno >= 0 ? 'rel-bom' : 'rel-mau'}">${r.saldoTurno >= 0 ? '+' : ''}${euros(r.saldoTurno)}</strong> no turno · ${euros(ind.tesouraria)} em caixa</p>
                <small>${typeof dif === 'number' ? `O habitual a esta hora é ${euros(dif)}.` : `Receita ${euros(r.receitaTotal)}, custos ${euros(r.custosTotal)}.`}</small></div>
            <div class="rel-cartao"><h3>Eficiência</h3>
                <p><strong>${relNum(e.atendidos)}</strong> doentes tratados · <strong>${relNum(e.chegadas)}</strong> chegadas</p>
                <small>${e.porAtender ? `${plural(e.porAtender, 'doente passa', 'doentes passam')} para o turno seguinte.` : 'Ninguém ficou por atender.'}${e.custoPorDoente === null ? '' : ` Cada doente custou ${euros(e.custoPorDoente)}.`}</small></div>
        </div>
        ${htmlHistoriasRelatorio(r.historias)}
        ${htmlObraRelatorio(r.obra)}
        ${htmlDesafiosRelatorio(r.desafios)}
        ${objetivos ? `<p class="rel-epoca">🏛️ Objetivos da época: ${objetivos.filter((o) => o.cumprido).length} de ${objetivos.length} no bom caminho. <small>Contam no fim da época, daqui a ${plural(TUTELA.turnosPorEpoca - state.tutela.turnoNaEpoca, 'turno', 'turnos')}.</small></p>` : ''}
        ${a.parcial ? '<p class="rel-nota">⚠️ Este turno foi carregado a meio: as medições só contam a parte jogada depois.</p>' : ''}
    </section>`;
}

// Linha "este turno / habitual / diferença"
function relLinhaHabitual(rotulo, atual, habitual, melhor, fmt = relNum) {
    const delta = typeof atual === 'number' && typeof habitual === 'number' ? Math.round((atual - habitual) * 10) / 10 : null;
    return `<tr><th scope="row">${rotulo}</th><td class="rel-num">${typeof atual === 'number' ? fmt(atual) : '—'}</td><td class="rel-num">${typeof habitual === 'number' ? fmt(habitual) : '—'}</td>${htmlVariacao(delta, melhor, fmt)}</tr>`;
}
const CABECALHO_HABITUAL = ['', 'Este turno', 'Habitual', 'Diferença'];
function relNotaHabitual(hab) {
    return hab
        ? `<p class="rel-nota">Habitual: média dos últimos ${hab.turnos} turnos à mesma hora.</p>`
        : `<p class="rel-nota">Ainda não há turnos suficientes à mesma hora para comparar (são precisos ${RELATORIO.comparaveisMinimo}). O dia e a noite não se comparam: a procura é muito diferente.</p>`;
}

// Camada 2: esperas, salas, exames, altas e desfechos
function htmlClinica(r, hab) {
    const a = r.analise;
    const espera = a.sectores
        .map((s) => {
            const classe = s.tempo === null ? '' : s.tempo <= s.meta ? 'rel-bom' : 'rel-mau';
            const h = hab?.tempos[s.id];
            return `<tr><th scope="row">${nomeComCor(s.id)}${s.amostraPequena && s.tempo !== null ? ` <small>só ${s.saidas} saída(s)</small>` : ''}</th><td class="rel-num ${classe}">${relMin(s.tempo)}</td><td class="rel-num">${s.meta} min</td><td class="rel-num">${relMin(h)}</td></tr>`;
        })
        .join('');
    const salas = a.sectores
        .filter((s) => s.id !== 'triagem')
        .map(
            (s) =>
                `<tr><th scope="row">${nomeComCor(s.id)}</th><td class="rel-num">${s.ocupacao}%</td><td class="rel-num">${s.pctCheia}%</td><td class="rel-num">${s.altas}</td><td class="rel-num">${s.internados}</td></tr>`,
        )
        .join('');
    const tri = a.sectores.find((s) => s.id === 'triagem');
    const re = a.sectores.find((s) => s.id === 'reanima');
    const onde = a.sectores.filter((s) => s.mortes || s.erros);
    const cama = r.tempos.cama;
    return `
        ${relTabela(`Tempo médio até à decisão ${ETIQUETA_DADO.estimativa}`, ['', 'Este turno', 'Meta', 'Habitual'], espera)}
        ${relTabela(`Salas ${ETIQUETA_DADO.medido}`, ['', 'Ocupação média', 'Tempo cheia', 'Altas', 'Internados'], salas)}
        <ul class="rel-factos">
            <li><strong>Triagem:</strong> a fila à entrada chegou a ${plural(tri.pico, 'doente', 'doentes')} (${tri.pctTriados}% já triados, à espera de sala)${tri.pctCheia ? ` e esteve acima do limite ${tri.pctCheia}% do turno` : ''}.</li>
            <li><strong>Reanimação:</strong> ${re.pctSemEquipa ? `sem médico ${re.pctSemEquipa}% do turno` : 'sempre com médico'}${re.pctCheia ? `, cheia ${re.pctCheia}% do turno` : ''}.</li>
            <li><strong>Camas:</strong> ${cama === null ? 'ninguém esperou por cama' : `espera média de ${cama} min por cama no internamento`}${r.aguardamCama ? `; ${plural(r.aguardamCama, 'doente ainda espera', 'doentes ainda esperam')}` : ''}.</li>
            <li><strong>Mortes e eventos adversos:</strong> ${onde.length ? onde.map((s) => `${NOME_SECTOR_CURTO[s.id]} (${[s.mortes ? plural(s.mortes, 'morte', 'mortes') : '', s.erros ? plural(s.erros, 'evento', 'eventos') : ''].filter(Boolean).join(', ')})`).join('; ') : 'nenhum'}.</li>
        </ul>
        ${htmlMcdtResumo(r.mcdtResumo, a.exames)}`;
}

// Camada 3: equipa, contas e recursos
function htmlGestaoRelatorio(r, hab) {
    const ind = r.indicadores;
    const linhaPL = (rotulo, valor, sub = '') =>
        valor
            ? `<tr><th scope="row">${rotulo}${sub ? ` <small>${sub}</small>` : ''}</th><td class="rel-num">${euros(valor)}</td></tr>`
            : '';
    const extras = [
        r.horasExtra ? `horas extra ${euros(r.horasExtra)}` : '',
        r.custoTarefeiros ? `tarefeiros ${euros(r.custoTarefeiros)}` : '',
    ]
        .filter(Boolean)
        .join(' · ');
    const total = (v) => `<tr class="rel-total"><th scope="row">Total</th><td class="rel-num">${euros(v)}</td></tr>`;
    const receitas = [
        linhaPL('Financiamento base', r.receitaBase),
        linhaPL(`Altas (${ind.altas})`, r.receitaAltas),
        linhaPL(`Internamentos (${ind.internados})`, r.receitaInt),
        linhaPL('Bónus de reputação', r.bonusRep),
        total(r.receitaTotal),
    ].join('');
    const custos = [
        linhaPL(`Salários (${r.deServico} de serviço)`, r.totalSalarios, extras ? `inclui ${extras}` : ''),
        linhaPL('Funcionamento', r.custoFuncionamento),
        linhaPL('Penalização de reputação', r.penalRep),
        linhaPL(`Multas por mortes (${ind.criticosPerdidos})`, r.multas),
        linhaPL(`Eventos adversos (${r.eventosAdversos})`, r.custoEventos),
        linhaPL('Doentes à espera de cama', r.custoEsperaCama, 'cuidados na urgência por hora de espera'),
        linhaPL(
            'Equipamento',
            r.equipamento?.custo || 0,
            r.equipamento?.avarias.length ? `manutenção e reparação: ${r.equipamento.avarias.join(', ')}` : 'manutenção',
        ),
        total(r.custosTotal),
    ].join('');
    const equipas = r.analise.sectores
        .map((s) => {
            const slots = SECTORS[s.id].slots;
            return `<tr><th scope="row">${nomeComCor(s.id)}</th><td class="rel-num">${relNum(s.equipaMedia)} de ${slots}</td><td class="rel-num">${s.fadiga === null ? '—' : `${s.fadiga}%`}</td><td class="rel-num">${s.saidas}</td></tr>`;
        })
        .join('');
    const m = hab?.media || {};
    const pct = (x) => `${relNum(x)}%`;
    const evolucao = [
        relLinhaHabitual('Chegadas', ind.chegadas, m.chegadas, null),
        relLinhaHabitual('Altas', ind.altas, m.altas, 'mais'),
        relLinhaHabitual('Receita', ind.receita, m.receita, 'mais', euros),
        relLinhaHabitual('Custos', ind.custos, m.custos, 'menos', euros),
        relLinhaHabitual('Saldo', ind.saldo, m.saldo, 'mais', euros),
        relLinhaHabitual('Reputação', ind.reputacao, m.reputacao, 'mais', pct),
        relLinhaHabitual('Fadiga no fim', ind.fadiga, m.fadiga, 'menos', pct),
        relLinhaHabitual('Eventos adversos', ind.erros, m.erros, 'menos'),
        relLinhaHabitual('Mortes', ind.criticosPerdidos, m.criticosPerdidos, 'menos'),
    ].join('');
    const e = r.analise.eficiencia;
    return `
        <div class="rel-grelha">${relTabela('Receitas', null, receitas)}${relTabela('Custos', null, custos)}</div>
        ${relTabela(`Equipas ${ETIQUETA_DADO.medido}`, ['', 'Lugares ocupados', 'Fadiga', 'Doentes tratados'], equipas)}
        <ul class="rel-factos">
            ${e.doentesPorProfissional === null ? '' : `<li><strong>Rendimento:</strong> ${relNum(e.doentesPorProfissional)} doentes por profissional de serviço.</li>`}
            <li><strong>Farmácia:</strong> stock a ${r.analise.farmacia}% no fim do turno.</li>
            ${r.baixasNovas ? `<li><strong>Baixas:</strong> ${plural(r.baixasNovas, 'baixa nova', 'baixas novas')} por fadiga.</li>` : ''}
        </ul>
        ${relTabela('Evolução dos indicadores', CABECALHO_HABITUAL, evolucao, 'rel-cmp')}
        ${relNotaHabitual(hab)}`;
}

// Tendências e gargalos que se repetem (também no painel Indicadores, js/graficos.js)
function htmlTendencias() {
    const lista = tendenciasIndicadores();
    const n = RELATORIO.janelaTendencia;
    const rec = gargalosRecorrentes();
    const fmt = (t, v) => (t.unidade === '€' ? euros(v) : `${relNum(v)}${t.unidade === 'min' ? ' min' : t.unidade}`);
    const SENTIDO = { melhor: ['↗ a melhorar', 'rel-bom'], pior: ['↘ a piorar', 'rel-mau'], estavel: ['→ estável', ''] };
    const tabela = lista?.length
        ? relTabela(
              `Tendências <small>últimos ${n} turnos contra os ${n} anteriores</small>`,
              ['', 'Antes', 'Agora', 'Sentido'],
              lista
                  .map(
                      (t) =>
                          `<tr><th scope="row">${t.nome}</th><td class="rel-num">${fmt(t, t.antes)}</td><td class="rel-num">${fmt(t, t.agora)}</td><td class="rel-var ${SENTIDO[t.sentido][1]}">${SENTIDO[t.sentido][0]}</td></tr>`,
                  )
                  .join(''),
          )
        : `<p class="rel-nota">As tendências aparecem com ${2 * n} turnos seguidos no mesmo modo de jogo.</p>`;
    const repetidos = rec.lista.filter((g) => g.vezes > 1);
    return `${tabela}${repetidos.length ? `<p><strong>Gargalos que se repetem</strong> (últimos ${rec.turnos} turnos): ${repetidos.map((g) => `${nomeComCor(g.id)} em ${g.vezes}`).join(' · ')}.</p>` : ''}`;
}

// Camada 4: causas, histórico e tendências
function htmlAnalise(r) {
    const g = r.analise.gargalo;
    const causas = g?.causas.length
        ? `<h3>Porque travou: ${nomeComCor(g.id)}</h3><ol class="rel-causas">${g.causas.map((c) => `<li>${c.texto} ${ETIQUETA_DADO[c.certeza]}<small>${c.conselho}</small></li>`).join('')}</ol>`
        : `<p>${g ? 'Os dados do turno não apontam uma causa clara para o gargalo.' : 'Sem gargalo neste turno, não há causas a apontar.'}</p>`;
    const hist = state.historico
        .slice(-6)
        .reverse()
        .map(
            (h) =>
                `<tr><th scope="row">${h.turno} ${h.hora === AFLUENCIA.inicioTurnoDia ? '☀️<span class="so-leitor"> dia</span>' : '🌙<span class="so-leitor"> noite</span>'}</th><td class="rel-num">${h.chegadas}</td><td class="rel-num">${relMin(h.tempos?.laranja)}</td><td class="rel-num">${h.criticosPerdidos}</td><td class="rel-num ${h.saldo >= 0 ? 'rel-bom' : 'rel-mau'}">${euros(h.saldo)}</td></tr>`,
        )
        .join('');
    return `${causas}
        ${htmlTendencias()}
        ${relTabela('Últimos turnos', ['Turno', 'Chegadas', 'Laranjas', 'Mortes', 'Saldo'], hist)}
        <button type="button" class="btn-secondary btn-mini" onclick="fecharRelatorio(); switchTab('ranking')">📈 Ver os gráficos</button>
        <p class="rel-nota"><strong>Medido</strong>: contado durante o turno. <strong>Estimativa</strong>: tempo médio calculado a partir de quem esteve à espera e de quem saiu. <strong>Provável</strong>: leitura dos dados, sem certeza de ser a causa.</p>`;
}

function avisosRelatorio(r) {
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
    if (r.assuntosNovos) avisos.push(`📨 ${r.assuntosNovos} assunto(s) novo(s) no Gabinete.`);
    return [...avisos, ...avisosRede(r.rede)];
}

function htmlRelatorio(r) {
    const ind = r.indicadores;
    const a = r.analise;
    const hab = habitualDoTurno();
    const avisos = avisosRelatorio(r);
    const foraDaMeta = a.sectores.filter((s) => s.tempo !== null && s.tempo > s.meta).length;
    const turnoTipo = r.horaInicio === AFLUENCIA.inicioTurnoDia ? 'dia' : 'noite';
    return `
        ${r.tutela?.fimDeEpoca ? htmlEpocaRelatorio(r.tutela.fimDeEpoca) : ''}${r.desafioDia ? htmlDesafioRelatorio(r) : r.cenario ? htmlCenarioRelatorio(r.cenario) : ''}
        ${htmlConquistasNovas(r.conquistas)}
        <p class="rel-sub">Turno ${ind.turno} (${turnoTipo}) · ${ind.chegadas} chegadas · ${ind.altas} altas · ${ind.internados} internamentos</p>
        ${htmlResumoExecutivo(r, hab)}
        ${avisos.length ? `<ul class="rel-avisos">${avisos.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
        <h2 class="rel-mais">Ver mais</h2>
        ${relCamada('clinica', '🩺 Desempenho clínico', foraDaMeta ? `${plural(foraDaMeta, 'sector', 'sectores')} fora da meta de espera` : 'esperas dentro das metas', htmlClinica(r, hab))}
        ${relCamada('gestao', '💼 Gestão', `fadiga ${r.fadigaFimTurno}% · custos ${euros(r.custosTotal)}`, htmlGestaoRelatorio(r, hab))}
        ${relCamada('analise', '🔎 Análise detalhada', 'causas, histórico e tendências', htmlAnalise(r))}`;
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
function htmlParcelas(parcelas) {
    return Object.entries(parcelas)
        .filter(([, v]) => v !== 0)
        .map(
            ([k, v]) =>
                `<tr><td>${NOME_PARCELA[k] || k}</td><td class="rel-num ${v >= 0 ? 'rel-bom' : 'rel-mau'}">${v > 0 ? '+' : ''}${v}</td></tr>`,
        )
        .join('');
}

function htmlCenarioRelatorio(c) {
    if (!c.terminado) return `<p class="rel-cenario">${c.emoji} Cenário ${c.nome}: turno ${c.jogados} de ${c.turnos}</p>`;
    const lugar = c.posicao ? `${c.posicao}º lugar nos recordes deste browser` : 'fora dos 5 melhores deste browser';
    return `<div class="rel-cenario-fim">
        <h2>${c.emoji} Cenário ${c.nome} concluído: ${c.pontuacao.total} pontos</h2>
        <p>${lugar}. O jogo continua em carreira livre.</p>
        <table class="rel-tabela">${htmlParcelas(c.pontuacao.parcelas)}</table>
    </div>`;
}
