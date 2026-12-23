#!/usr/bin/env node
// Auditoria de equilíbrio em épocas completas (56 turnos), comparando base e PR.
// Corre duas políticas reprodutíveis: sem gestão e escala automática.
// Uso: node tools/auditar-epocas.js --base-dir _base --pr-dir . --sementes 1,7,42
//      node tools/auditar-epocas.js --base-dir _base --pr-dir . --bloquear-regressao

const path = require('node:path');

const TURNOS_EPOCA = 56;
const SEMENTES_OMISSAO = [1, 7, 42];
const ESTRATEGIAS = [
    { id: 'semGestao', nome: 'Sem gestão', gestor: false },
    { id: 'escalaAuto', nome: 'Escala automática', gestor: true },
];

const METRICAS = [
    { chave: 'saldoPorTurno', nome: 'Saldo médio por turno', unidade: '€', sentido: 'max', limite: -500 },
    { chave: 'mortesPorTurno', nome: 'Mortes médias por turno', unidade: '', sentido: 'min', limite: 0.05 },
    { chave: 'tempoLaranja', nome: 'Espera média Laranja', unidade: ' min', sentido: 'min', limite: 10 },
    { chave: 'eficacia', nome: 'Turnos eficazes', unidade: '%', sentido: 'max', limite: -5 },
    { chave: 'taxaMcdt', nome: 'Taxa de conclusão dos pedidos MCDT', unidade: '%', sentido: 'max', limite: -5 },
    { chave: 'objetivosCumpridos', nome: 'Objetivos da tutela cumpridos', unidade: '', sentido: 'max', limite: -0.5 },
    { chave: 'posicaoLiga', nome: 'Posição média na Liga', unidade: 'º', sentido: 'min', limite: 0.5 },
    { chave: 'despedidoPct', nome: 'Épocas com despedimento', unidade: '%', sentido: 'min', limite: 10 },
];

function soma(linhas, chave) {
    return linhas.reduce((total, linha) => total + (Number(linha[chave]) || 0), 0);
}

function mediaValores(valores) {
    const validos = valores.filter((v) => typeof v === 'number' && Number.isFinite(v));
    return validos.length ? validos.reduce((total, v) => total + v, 0) / validos.length : null;
}

/** Resume uma época completa sem esconder turnos sem saídas ou sem exames. */
function resumirEpoca(linhas) {
    if (!Array.isArray(linhas) || linhas.length === 0) throw new Error('A simulação não devolveu turnos.');
    const ultimo = linhas[linhas.length - 1];
    const turnos = linhas.length;
    const avaliados = Number(ultimo.mcdtAvaliados) || 0;
    const concluidos = Number(ultimo.mcdtConcluidos) || 0;
    const pedidos = Number(ultimo.mcdtPedidos) || concluidos + (Number(ultimo.mcdtFila) || 0) + (Number(ultimo.mcdtEmCurso) || 0);
    const eficazes = linhas.filter((l) => l.eficaz === true).length;
    return {
        turnos,
        altas: soma(linhas, 'altas'),
        internados: soma(linhas, 'internados'),
        saldo: soma(linhas, 'saldo'),
        saldoPorTurno: soma(linhas, 'saldo') / turnos,
        mortes: soma(linhas, 'mortes'),
        mortesPorTurno: soma(linhas, 'mortes') / turnos,
        erros: soma(linhas, 'erros'),
        tempoLaranja: mediaValores(linhas.map((l) => l.tLaranja)),
        eficazes,
        eficacia: (eficazes / turnos) * 100,
        posicaoLiga: mediaValores(linhas.map((l) => l.posicaoLiga)),
        mcdtAvaliados: avaliados,
        mcdtPedidos: pedidos,
        mcdtConcluidos: concluidos,
        taxaMcdt: pedidos > 0 ? (concluidos / pedidos) * 100 : null,
        mcdtPendentes: (Number(ultimo.mcdtFila) || 0) + (Number(ultimo.mcdtEmCurso) || 0),
        objetivosCumpridos: Number(ultimo.objetivosCumpridos) || 0,
        confiancaTutela: Number(ultimo.confiancaTutela) || 0,
        despedido: ultimo.despedido === true,
        staffFinal: Number(ultimo.staffFinal) || 0,
        baixas: soma(linhas, 'baixas'),
    };
}

function mediaResumos(resumos) {
    const chaves = Object.keys(resumos[0] || {});
    const resultado = {};
    for (const chave of chaves) {
        const valores = resumos.map((r) => r[chave]).filter((v) => typeof v === 'number' && Number.isFinite(v));
        resultado[chave] = valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
    }
    resultado.despedidoPct = resumos.length ? (resumos.filter((r) => r.despedido).length / resumos.length) * 100 : 0;
    return resultado;
}

function analisarSementes(texto) {
    if (!texto) return SEMENTES_OMISSAO;
    const sementes = [
        ...new Set(
            String(texto)
                .split(',')
                .map((s) => Number.parseInt(s.trim(), 10))
                .filter(Number.isFinite),
        ),
    ];
    return sementes.length ? sementes : SEMENTES_OMISSAO;
}

function executarSimulacao(dir, turnos, semente, gestor) {
    const raiz = path.resolve(dir);
    const { carregarJogo } = require(path.join(raiz, 'tools', 'carregar-jogo.js'));
    const jogo = carregarJogo({ semente });
    if (gestor) jogo.correr('state.escalaAuto = true');
    const linhas = [];
    for (let t = 0; t < turnos; t++) {
        const r = jogo.simularTurnoCompleto();
        const s = jogo.state;
        linhas.push({
            altas: s.turno.altas,
            internados: s.turno.internados,
            saldo: r.saldoTurno,
            mortes: s.turno.criticosPerdidos,
            erros: r.eventosAdversos,
            tLaranja: r.tempos.laranja,
            eficaz: Boolean(r.liga?.eficaz),
            posicaoLiga: r.liga?.posicao ?? null,
            mcdtAvaliados: s.mcdt.avaliados,
            mcdtConcluidos: s.mcdt.concluidos,
            mcdtFila: s.mcdt.fila.length,
            mcdtEmCurso: s.mcdt.emCurso.length,
            // Pedidos reais = exames concluídos + pedidos ainda na fila ou em processamento.
            // O contador avaliados inclui admissões sem pedido e não serve de denominador.
            mcdtPedidos: s.mcdt.concluidos + s.mcdt.fila.length + s.mcdt.emCurso.length,
            objetivosCumpridos: r.tutela?.fimDeEpoca?.cumpridos ?? null,
            confiancaTutela: s.tutela.confianca,
            despedido: s.tutela.despedido,
            staffFinal: s.staff.length,
            baixas: r.baixasNovas,
        });
    }
    return resumirEpoca(linhas);
}

function arredondar(n, casas = 1) {
    if (n === null || n === undefined) return null;
    const f = 10 ** casas;
    return Math.round(n * f) / f;
}

function avaliarRegressoes(comparacoes) {
    const problemas = [];
    for (const estrategia of ESTRATEGIAS) {
        const par = comparacoes[estrategia.id];
        for (const metrica of METRICAS) {
            const base = par.base[metrica.chave];
            const pr = par.pr[metrica.chave];
            if (base === null || pr === null) continue;
            const delta = pr - base;
            const regressao = metrica.sentido === 'max' ? delta < metrica.limite : delta > metrica.limite;
            if (regressao) problemas.push({ estrategia: estrategia.nome, metrica: metrica.nome, base, pr, delta, limite: metrica.limite });
        }
    }
    return problemas;
}

/** Só declara dominância se uma política não for pior em nenhum indicador-chave. */
function detetarDominancia(semGestao, escalaAuto) {
    const criterios = [
        ['mortesPorTurno', 'min'],
        ['saldoPorTurno', 'max'],
        ['tempoLaranja', 'min'],
        ['eficacia', 'max'],
        ['taxaMcdt', 'max'],
    ];
    const domina = (a, b) => {
        let estritamenteMelhor = false;
        for (const [chave, sentido] of criterios) {
            const x = a[chave];
            const y = b[chave];
            if (x === null || y === null) continue;
            if (sentido === 'min' && x > y + 0.0001) return false;
            if (sentido === 'max' && x < y - 0.0001) return false;
            if (sentido === 'min' && x < y - 0.0001) estritamenteMelhor = true;
            if (sentido === 'max' && x > y + 0.0001) estritamenteMelhor = true;
        }
        return estritamenteMelhor;
    };
    if (domina(escalaAuto, semGestao)) return 'Escala automática domina nos indicadores comparados.';
    if (domina(semGestao, escalaAuto)) return 'Sem gestão domina nos indicadores comparados.';
    return 'Não há dominância clara: existem compromissos entre os indicadores.';
}

function formatar(valor, metrica) {
    if (valor === null || valor === undefined) return 'n/d';
    const n = arredondar(valor, 1);
    const texto = n.toLocaleString('pt-PT', { maximumFractionDigits: 1 });
    if (metrica.unidade === '€') return `€${texto}`;
    return `${texto}${metrica.unidade}`;
}

function montarRelatorio(comparacoes, sementes, turnos, regressões) {
    const linhas = [
        '## Auditoria de equilíbrio — épocas completas',
        '',
        `_Época de ${turnos} turnos; ${sementes.length} sementes (${sementes.join(', ')}); comparação base vs. PR._`,
        '',
    ];
    for (const estrategia of ESTRATEGIAS) {
        const par = comparacoes[estrategia.id];
        linhas.push(`### ${estrategia.nome}`, '', '| Métrica | Base | PR | Variação |', '|---|---:|---:|---:|');
        for (const metrica of METRICAS) {
            const base = par.base[metrica.chave];
            const pr = par.pr[metrica.chave];
            const delta = base === null || pr === null ? null : pr - base;
            linhas.push(
                `| ${metrica.nome} | ${formatar(base, metrica)} | ${formatar(pr, metrica)} | ${delta === null ? 'n/d' : formatar(delta, metrica)} |`,
            );
        }
        linhas.push('');
        linhas.push(`Dominância dentro do PR: ${detetarDominancia(comparacoes.semGestao.pr, comparacoes.escalaAuto.pr)}`, '');
    }
    if (regressões.length) {
        linhas.push('### Alertas de regressão');
        for (const r of regressões) {
            linhas.push(
                `- **${r.estrategia} — ${r.metrica}:** ${formatar(r.base, { unidade: '' })} → ${formatar(r.pr, { unidade: '' })}; limite ultrapassado.`,
            );
        }
    } else {
        linhas.push('### Alertas de regressão', 'Sem regressões acima dos limiares definidos.');
    }
    linhas.push('', 'A comparação é determinística por semente. A auditoria não altera parâmetros nem aplica correções ao equilíbrio.');
    return linhas.join('\n');
}

function lerOpcao(args, nome, omissao) {
    const i = args.indexOf(`--${nome}`);
    return i === -1 ? omissao : args[i + 1];
}

function main() {
    const args = process.argv.slice(2);
    const baseDir = lerOpcao(args, 'base-dir', '.');
    const prDir = lerOpcao(args, 'pr-dir', '.');
    const turnos = Number.parseInt(lerOpcao(args, 'turnos', String(TURNOS_EPOCA)), 10) || TURNOS_EPOCA;
    const sementes = analisarSementes(lerOpcao(args, 'sementes', ''));
    const comparacoes = {};

    for (const estrategia of ESTRATEGIAS) {
        const base = sementes.map((semente) => executarSimulacao(baseDir, turnos, semente, estrategia.gestor));
        const pr = sementes.map((semente) => executarSimulacao(prDir, turnos, semente, estrategia.gestor));
        comparacoes[estrategia.id] = { base: mediaResumos(base), pr: mediaResumos(pr) };
    }

    const regressões = avaliarRegressoes(comparacoes);
    const relatorio = montarRelatorio(comparacoes, sementes, turnos, regressões);
    console.log(relatorio);
    if (process.env.GITHUB_STEP_SUMMARY) require('node:fs').appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${relatorio}\n`);
    if (args.includes('--bloquear-regressao') && regressões.length) process.exitCode = 1;
}

if (require.main === module) {
    try {
        main();
    } catch (erro) {
        console.error(`Auditoria de épocas não concluída: ${erro.message}`);
        process.exitCode = 1;
    }
}

module.exports = {
    TURNOS_EPOCA,
    SEMENTES_OMISSAO,
    ESTRATEGIAS,
    METRICAS,
    resumirEpoca,
    mediaResumos,
    analisarSementes,
    avaliarRegressoes,
    detetarDominancia,
    montarRelatorio,
};
