// --- GRÁFICOS DE INDICADORES (interface; SVG sem bibliotecas) ---
// Pequenos gráficos de linhas e barras a partir de state.historico (js/indicadores.js).
// Cores: variáveis do tema; cada série tem legenda e o último valor escrito ao lado.

const GRAF = { w: 320, h: 140, m: { t: 12, r: 44, b: 22, l: 36 } };

function escalaGrafico(min, max, a, b) {
    const span = max - min || 1;
    return (v) => a + ((v - min) / span) * (b - a);
}

// series: [{ nome, cor, valores: [números ou null], tracejado? }]
// opcoes: { titulo, unidade, min?, max?, invertido?, barras?, referencias: [{ valor, nome }] }
function graficoSVG(turnos, series, opcoes) {
    const { w, h, m } = GRAF;
    const todos = series.flatMap((s) => s.valores).filter((v) => v !== null && v !== undefined);
    const refs = opcoes.referencias || [];
    const min = opcoes.min ?? Math.min(0, ...todos, ...refs.map((r) => r.valor));
    let max = opcoes.max ?? Math.max(...todos, ...refs.map((r) => r.valor), 1);
    if (min === max) max = min + 1;
    const x = escalaGrafico(0, Math.max(1, turnos.length - 1), m.l, w - m.r);
    const y = opcoes.invertido ? escalaGrafico(min, max, m.t, h - m.b) : escalaGrafico(min, max, h - m.b, m.t);
    const u = opcoes.unidade || '';
    const fmt = (v) => `${Math.round(v).toLocaleString('pt-PT')}${u}`;

    let svg = `<svg viewBox="0 0 ${w} ${h}" class="grafico" role="img" aria-label="${opcoes.titulo}">`;
    // Grelha discreta: mínimo, máximo e zero
    for (const v of new Set([min, max, ...(min < 0 && max > 0 ? [0] : [])])) {
        svg += `<line x1="${m.l}" x2="${w - m.r}" y1="${y(v)}" y2="${y(v)}" class="graf-grelha"/>`;
        svg += `<text x="${m.l - 4}" y="${y(v) + 3}" class="graf-eixo" text-anchor="end">${fmt(v)}</text>`;
    }
    for (const r of refs) {
        svg += `<line x1="${m.l}" x2="${w - m.r}" y1="${y(r.valor)}" y2="${y(r.valor)}" class="graf-meta"/>`;
        svg += `<text x="${w - m.r + 4}" y="${y(r.valor) + 3}" class="graf-eixo">${r.nome}</text>`;
    }
    if (turnos.length) {
        svg += `<text x="${m.l}" y="${h - 6}" class="graf-eixo">T${turnos[0]}</text>`;
        svg += `<text x="${w - m.r}" y="${h - 6}" class="graf-eixo" text-anchor="end">T${turnos.at(-1)}</text>`;
    }

    if (opcoes.barras) {
        const s = series[0];
        const larg = Math.max(2, ((w - m.l - m.r) / Math.max(1, turnos.length)) * 0.7);
        s.valores.forEach((v, i) => {
            if (v === null) return;
            const y0 = y(Math.max(min, 0));
            const yv = y(v);
            const classe = v >= 0 ? 'graf-pos' : 'graf-neg';
            svg += `<rect x="${x(i) - larg / 2}" y="${Math.min(y0, yv)}" width="${larg}" height="${Math.max(1, Math.abs(yv - y0))}" rx="1.5" class="${classe}"><title>Turno ${turnos[i]}: ${fmt(v)}</title></rect>`;
        });
    } else {
        for (const s of series) {
            const pts = s.valores.map((v, i) => (v === null || v === undefined ? null : `${x(i)},${y(v)}`));
            const caminho = pts.filter(Boolean).join(' ');
            if (caminho) {
                svg += `<polyline points="${caminho}" fill="none" stroke="${s.cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"${s.tracejado ? ' stroke-dasharray="4 3"' : ''}/>`;
            }
            // Pontos de toque invisíveis com o valor (tooltip nativa)
            s.valores.forEach((v, i) => {
                if (v === null || v === undefined) return;
                svg += `<circle cx="${x(i)}" cy="${y(v)}" r="6" class="graf-alvo"><title>Turno ${turnos[i]} · ${s.nome}: ${fmt(v)}</title></circle>`;
            });
            const ultimo = s.valores.findLastIndex((v) => v !== null && v !== undefined);
            if (ultimo >= 0) {
                svg += `<circle cx="${x(ultimo)}" cy="${y(s.valores[ultimo])}" r="3" fill="${s.cor}"/>`;
                svg += `<text x="${x(ultimo) + 6}" y="${y(s.valores[ultimo]) + 3}" class="graf-valor">${fmt(s.valores[ultimo])}</text>`;
            }
        }
    }
    svg += '</svg>';
    const legenda =
        series.length > 1
            ? `<div class="graf-legenda">${series.map((s) => `<span><i style="background:${s.cor}"></i>${s.nome}</span>`).join('')}</div>`
            : '';
    return `<figure class="graf-cartao"><figcaption>${opcoes.titulo}</figcaption>${legenda}${svg}</figure>`;
}

let chaveIndicadores = '';
function renderizarIndicadores() {
    const h = state.historico || [];
    const chave = `${h.length}:${h.at(-1)?.turno ?? 0}`;
    if (chave === chaveIndicadores) return;
    chaveIndicadores = chave;

    const resumo = document.getElementById('indicadores-resumo');
    const graficos = document.getElementById('indicadores-graficos');
    if (!resumo || !graficos) return;
    if (!h.length) {
        resumo.innerHTML = '<p class="gabinete-vazio">Os indicadores aparecem depois do primeiro turno.</p>';
        graficos.innerHTML = '';
        document.getElementById('indicadores-tendencias').innerHTML = '';
        setTxt('indicadores-sub', '');
        return;
    }
    const med = mediaIndicadores(14);
    setTxt('indicadores-sub', `médias dos últimos ${med.turnos} turno(s)`);
    const kpi = (rotulo, valor) => `<div class="kpi"><span class="kpi-label">${rotulo}</span><span class="kpi-value">${valor}</span></div>`;
    resumo.innerHTML = [
        kpi('Saldo por turno', `€${med.saldo.toLocaleString('pt-PT')}`),
        kpi('Doentes por turno', med.chegadas),
        kpi('Altas por turno', med.altas),
        kpi('Tempo Laranja', `${med.tLaranja} min`),
        kpi('Tempo Amarelo', `${med.tAmarelo} min`),
        kpi('Erros por turno', med.erros.toLocaleString('pt-PT')),
        kpi('Fadiga no fim', `${med.fadiga}%`),
    ].join('');

    document.getElementById('indicadores-tendencias').innerHTML = htmlTendencias();

    const turnos = h.map((r) => r.turno);
    const cor = (v) => `var(${v})`;
    graficos.innerHTML = [
        graficoSVG(turnos, [{ nome: 'Saldo', valores: h.map((r) => r.saldo) }], { titulo: 'Saldo do turno (€)', barras: true }),
        graficoSVG(
            turnos,
            [
                { nome: 'Chegadas', cor: cor('--accent-cyan'), valores: h.map((r) => r.chegadas) },
                { nome: 'Atendidos', cor: cor('--accent-indigo'), valores: h.map((r) => r.altas + r.internados) },
            ],
            { titulo: 'Doentes por turno' },
        ),
        graficoSVG(
            turnos,
            [
                { nome: 'Laranja', cor: cor('--tri-laranja'), valores: h.map((r) => r.tempos?.laranja ?? null) },
                { nome: 'Amarelo', cor: cor('--tri-amarelo'), valores: h.map((r) => r.tempos?.amarelo ?? null) },
            ],
            {
                titulo: 'Tempo médio de espera (min)',
                referencias: [
                    { valor: TEMPO_META.laranja, nome: 'meta 🟠' },
                    { valor: TEMPO_META.amarelo, nome: 'meta 🟡' },
                ],
            },
        ),
        graficoSVG(turnos, [{ nome: 'Reputação', cor: cor('--accent-emerald'), valores: h.map((r) => r.reputacao) }], {
            titulo: 'Reputação (%)',
            min: 0,
            max: 100,
            unidade: '%',
        }),
        graficoSVG(turnos, [{ nome: 'Posição', cor: cor('--accent-cyan'), valores: h.map((r) => r.posicao) }], {
            titulo: 'Posição na liga',
            min: 1,
            max: state.league.length,
            invertido: true,
            unidade: 'º',
        }),
    ].join('');
}
