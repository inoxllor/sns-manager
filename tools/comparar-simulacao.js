#!/usr/bin/env node
// Compara o equilíbrio do jogo (tools/simular.js) entre duas versões (base vs. PR)
// em várias sementes e publica um único comentário compacto no PR. Sem IA e sem API keys.
//
// Uso:
//   node tools/comparar-simulacao.js --base-dir _base --pr-dir .
//   node tools/comparar-simulacao.js --base-dir _base --pr-dir . --sem-comentar
//   node tools/comparar-simulacao.js --base-dir _base --pr-dir . --turnos 20 --sementes 1,7,42

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

// Marcador escondido que identifica o comentário, para o atualizar em vez de criar outro.
const MARCADOR = '<!-- equilibrio-pr -->';

const SEMENTES_OMISSAO = [1, 7, 42];
const TURNOS_OMISSAO = 20;

const METRICAS = [
    { chave: 'altas', rotulo: 'Altas', casas: 0 },
    { chave: 'internados', rotulo: 'Internamentos', casas: 0 },
    { chave: 'mortes', rotulo: 'Mortes', casas: 0 },
    { chave: 'erros', rotulo: 'Erros clínicos', casas: 0 },
    { chave: 'saldo', rotulo: 'Saldo (€)', casas: 0, moeda: true },
    { chave: 'reputacao', rotulo: 'Reputação final', casas: 1 },
    { chave: 'fadiga', rotulo: 'Fadiga média', casas: 1 },
    { chave: 'baixas', rotulo: 'Baixas (soma turnos)', casas: 0 },
    { chave: 'extra', rotulo: 'Horas extra (€)', casas: 0, moeda: true },
];

/** Reduz a lista de turnos de uma semente a um resumo numérico. */
function resumirTurnos(linhas) {
    if (!Array.isArray(linhas) || linhas.length === 0) {
        return { altas: 0, internados: 0, mortes: 0, erros: 0, saldo: 0, reputacao: 0, fadiga: 0, baixas: 0, extra: 0 };
    }
    const soma = (k) => linhas.reduce((acc, l) => acc + (Number(l[k]) || 0), 0);
    const ultimo = linhas[linhas.length - 1];
    return {
        altas: soma('altas'),
        internados: soma('internados'),
        mortes: soma('mortes'),
        erros: soma('erros'),
        saldo: soma('saldo'),
        reputacao: Number(ultimo.reputacao) || 0,
        fadiga: soma('fadiga') / linhas.length,
        baixas: soma('baixas'),
        extra: soma('extra'),
    };
}

/** Calcula a média de um conjunto de resumos (um por semente). */
function mediaResumos(resumos) {
    const out = {};
    for (const m of METRICAS) {
        const soma = resumos.reduce((acc, r) => acc + (Number(r[m.chave]) || 0), 0);
        out[m.chave] = resumos.length ? soma / resumos.length : 0;
    }
    return out;
}

/** Compara resumos por semente entre base e PR. */
function compararResultados(porSemente) {
    const baseMedia = mediaResumos(porSemente.map((x) => x.base));
    const prMedia = mediaResumos(porSemente.map((x) => x.pr));
    const linhas = METRICAS.map((m) => {
        const base = arredondar(baseMedia[m.chave], m.casas);
        const pr = arredondar(prMedia[m.chave], m.casas);
        const delta = arredondar(pr - base, m.casas);
        return { ...m, base, pr, delta };
    });
    const alteradas = linhas.filter((l) => l.delta !== 0);
    return { linhas, alteradas, porSemente };
}

function arredondar(valor, casas) {
    const fator = 10 ** casas;
    const r = Math.round(valor * fator) / fator;
    return Object.is(r, -0) ? 0 : r;
}

function formatarNumero(valor, metrica) {
    const n = arredondar(valor, metrica.casas);
    const txt = metrica.casas > 0 ? n.toFixed(metrica.casas) : String(n);
    return metrica.moeda ? `€${txt}` : txt;
}

function formatarDelta(valor, metrica) {
    const n = arredondar(valor, metrica.casas);
    if (n === 0) return '=';
    const sinal = n > 0 ? '+' : '-';
    const abs = Math.abs(n);
    const txt = metrica.casas > 0 ? abs.toFixed(metrica.casas) : String(abs);
    return metrica.moeda ? `${sinal}€${txt}` : `${sinal}${txt}`;
}

/** Gera o corpo Markdown do comentário no PR. */
function montarComentario(comparacao, info = {}) {
    const sementes = info.sementes || SEMENTES_OMISSAO;
    const turnos = info.turnos || TURNOS_OMISSAO;
    const refs = info.baseSha && info.prSha ? `(\`${info.baseSha.slice(0, 7)}\` → \`${info.prSha.slice(0, 7)}\`)` : '';
    const cab = [
        MARCADOR,
        `### 📊 Equilíbrio da simulação ${refs}`.trim(),
        `_Média de ${sementes.length} sementes (${sementes.join(', ')}), ${turnos} turnos, equipa inicial sem gestão._`,
        '',
    ];

    if (comparacao.alteradas.length === 0) {
        cab.push('**Sem alterações** nos resultados da simulação face à base.');
    } else {
        const resumo = comparacao.alteradas.map((l) => `${l.rotulo} ${formatarDelta(l.delta, l)}`).join(', ');
        cab.push(`**Métricas alteradas:** ${resumo}.`);
    }

    cab.push('', '| Métrica | Base | PR | Delta |', '|---|---:|---:|---:|');
    for (const l of comparacao.linhas) {
        cab.push(`| ${l.rotulo} | ${formatarNumero(l.base, l)} | ${formatarNumero(l.pr, l)} | ${formatarDelta(l.delta, l)} |`);
    }

    if (comparacao.porSemente.length > 0) {
        cab.push('', '<details>', '<summary>Detalhe por semente (saldo, mortes, erros, reputação)</summary>', '');
        cab.push('| Semente | Saldo base | Saldo PR | Mortes (base→PR) | Erros (base→PR) | Reput. (base→PR) |');
        cab.push('|---:|---:|---:|---:|---:|---:|');
        for (const s of comparacao.porSemente) {
            cab.push(
                `| ${s.semente} | €${s.base.saldo} | €${s.pr.saldo} | ${s.base.mortes}→${s.pr.mortes} | ${s.base.erros}→${s.pr.erros} | ${s.base.reputacao}→${s.pr.reputacao} |`,
            );
        }
        cab.push('', '</details>');
    }

    return cab.join('\n');
}

function executarSimulacao(dir, turnos, semente) {
    const script = path.resolve(dir, 'tools', 'simular.js');
    const saida = execFileSync('node', [script, '--turnos', String(turnos), '--semente', String(semente), '--json'], {
        cwd: dir,
        encoding: 'utf8',
        maxBuffer: 10 * 1024 * 1024,
    });
    return JSON.parse(saida);
}

function lerOpcao(args, nome, omissao) {
    const i = args.indexOf(`--${nome}`);
    return i === -1 ? omissao : args[i + 1];
}

function analisarSementes(texto) {
    if (!texto) return SEMENTES_OMISSAO;
    const lista = String(texto)
        .split(',')
        .map((s) => Number.parseInt(s.trim(), 10))
        .filter((n) => Number.isFinite(n));
    return lista.length > 0 ? lista : SEMENTES_OMISSAO;
}

// --- GitHub (REST, com o GITHUB_TOKEN do Actions) ---

async function github(caminho, opcoes = {}) {
    const resp = await fetch(`https://api.github.com${caminho}`, {
        ...opcoes,
        headers: {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
            'X-GitHub-Api-Version': '2022-11-28',
            Accept: 'application/vnd.github+json',
            ...(opcoes.headers || {}),
        },
    });
    if (!resp.ok) throw new Error(`GitHub ${opcoes.method || 'GET'} ${caminho}: HTTP ${resp.status} ${await resp.text()}`);
    return resp;
}

async function publicarComentario(repo, numero, corpo) {
    let existente = null;
    for (let pagina = 1; !existente; pagina++) {
        const lista = await (await github(`/repos/${repo}/issues/${numero}/comments?per_page=100&page=${pagina}`)).json();
        existente = lista.find((c) => c.body?.startsWith(MARCADOR) && c.user?.type === 'Bot');
        if (lista.length < 100) break;
    }
    const opcoes = { method: existente ? 'PATCH' : 'POST', body: JSON.stringify({ body: corpo }) };
    const caminho = existente ? `/repos/${repo}/issues/comments/${existente.id}` : `/repos/${repo}/issues/${numero}/comments`;
    const resp = await (await github(caminho, opcoes)).json();
    console.log(`Comentário ${existente ? 'atualizado' : 'criado'}: ${resp.html_url}`);
}

async function main() {
    const args = process.argv.slice(2);
    const baseDir = lerOpcao(args, 'base-dir', '_base');
    const prDir = lerOpcao(args, 'pr-dir', '.');
    const turnos = Number.parseInt(lerOpcao(args, 'turnos', String(TURNOS_OMISSAO)), 10) || TURNOS_OMISSAO;
    const sementes = analisarSementes(lerOpcao(args, 'sementes', ''));

    const porSemente = sementes.map((semente) => ({
        semente,
        base: resumirTurnos(executarSimulacao(baseDir, turnos, semente)),
        pr: resumirTurnos(executarSimulacao(prDir, turnos, semente)),
    }));
    const comparacao = compararResultados(porSemente);
    const corpo = montarComentario(comparacao, {
        sementes,
        turnos,
        baseSha: process.env.PR_BASE_SHA || '',
        prSha: process.env.PR_SHA || '',
    });

    const repo = process.env.GITHUB_REPOSITORY;
    const numero = process.env.PR_NUMERO;
    if (args.includes('--sem-comentar') || !numero || !repo || !process.env.GITHUB_TOKEN) {
        console.log(corpo);
    } else {
        await publicarComentario(repo, numero, corpo);
    }

    if (process.env.GITHUB_STEP_SUMMARY) {
        fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${corpo}\n`);
    }
}

if (require.main === module) {
    main().catch((erro) => {
        console.error(`Comparação de equilíbrio não concluída: ${erro.message}`);
    });
}

module.exports = {
    MARCADOR,
    METRICAS,
    SEMENTES_OMISSAO,
    TURNOS_OMISSAO,
    resumirTurnos,
    mediaResumos,
    compararResultados,
    formatarNumero,
    formatarDelta,
    montarComentario,
    analisarSementes,
};
