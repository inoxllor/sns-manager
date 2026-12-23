// Testes da revisão automática de PRs (tools/revisao-ia.js), sem chamar as APIs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ia = require('../tools/revisao-ia.js');

const DIFF = [
    'diff --git a/js/regras.js b/js/regras.js',
    '--- a/js/regras.js',
    '+++ b/js/regras.js',
    '@@ -1 +1 @@',
    '-a',
    '+b',
    'diff --git a/package-lock.json b/package-lock.json',
    '--- a/package-lock.json',
    '+++ b/package-lock.json',
    '@@ -1 +1 @@',
    '-x',
    '+y',
    '',
].join('\n');

const gemini = ia.FORNECEDORES.find((f) => f.id === 'gemini');

test('a revisão técnica automática usa exclusivamente Gemini', () => {
    assert.deepEqual(
        ia.FORNECEDORES.map((f) => f.id),
        ['gemini'],
    );
});

test('filtrarDiff tira o package-lock.json e mantém o código', () => {
    const { diff, ignorados } = ia.filtrarDiff(DIFF);
    assert.deepEqual(ignorados, ['package-lock.json']);
    assert.ok(diff.includes('js/regras.js'));
    assert.doesNotMatch(diff, /package-lock/);
});

test('cortar só corta acima do limite e avisa', () => {
    assert.deepEqual(ia.cortar('abc', 10), { texto: 'abc', cortado: false });
    const r = ia.cortar('x'.repeat(50), 10);
    assert.equal(r.cortado, true);
    assert.match(r.texto, /40 caracteres omitidos/);
});

test('as instruções tratam o diff como não fidedigno e incluem as regras do AGENTS.md', () => {
    const texto = ia.instrucoes('usar aleatorio()', false);
    assert.match(texto, /NÃO FIDEDIGNOS/);
    assert.ok(texto.includes('usar aleatorio()'));
    assert.match(texto, /português europeu/);
});

test('montarPedido usa a API Gemini e mantém a chave só no cabeçalho', () => {
    const pedido = ia.montarPedido(gemini, 'CHAVE', 'sis', 'diff');
    assert.ok(pedido.url.includes('generativelanguage.googleapis.com/v1beta/models/'));
    assert.ok(pedido.url.endsWith(':generateContent'));
    assert.equal(pedido.headers['x-goog-api-key'], 'CHAVE');
    assert.equal(pedido.body.systemInstruction.parts[0].text, 'sis');
    assert.equal(pedido.body.contents[0].parts[0].text, 'diff');
    assert.doesNotMatch(pedido.url, /CHAVE/);
});

test('extrairTexto lê a resposta Gemini e ignora partes de raciocínio', () => {
    const resposta = {
        candidates: [{ content: { parts: [{ text: 'pensei', thought: true }, { text: 'Sem problemas relevantes.' }] } }],
    };
    assert.equal(ia.extrairTexto(gemini, resposta), 'Sem problemas relevantes.');
    assert.equal(ia.extrairTexto(gemini, {}), '');
});

test('consultar sem chave não chama a API e identifica o secret Gemini', async () => {
    const antes = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    let chamada = false;
    const r = await ia.consultar(gemini, 's', 'c', async () => {
        chamada = true;
    });
    if (antes !== undefined) process.env.GEMINI_API_KEY = antes;
    assert.equal(chamada, false);
    assert.equal(r.ok, false);
    assert.match(r.texto, /GEMINI_API_KEY/);
});

function respostaHttp(status, json) {
    return { ok: status >= 200 && status < 300, status, json: async () => json };
}

test('consultar transforma erros HTTP definitivos num aviso, sem lançar', async () => {
    const antes = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'teste';
    const r = await ia.consultar(
        gemini,
        's',
        'c',
        async () => respostaHttp(401, { error: { message: 'Invalid API Key' } }),
        async () => {},
    );
    if (antes === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = antes;
    assert.equal(r.ok, false);
    assert.match(r.texto, /401/);
});

test('montarComentario identifica Gemini e não atribui autoridade de merge à IA', () => {
    const corpo = ia.montarComentario(
        [{ nome: 'Gemini', modelo: 'm', papel: 'revisão técnica', ok: true, texto: 'Tudo bem.', cortado: false }],
        { sha: 'abcdef123456', ignorados: ['package-lock.json'] },
    );
    assert.ok(corpo.startsWith(ia.MARCADOR));
    assert.match(corpo, /Revisão técnica automática — Gemini/);
    assert.match(corpo, /É consultiva/);
    assert.match(corpo, /`abcdef1`/);
    assert.match(corpo, /Tudo bem/);
});

test('consultar repete erros temporários e depois passa ao modelo alternativo do Gemini', async () => {
    const antes = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'teste';
    const urls = [];
    const esperas = [];
    const r = await ia.consultar(
        gemini,
        's',
        'c',
        async (url) => {
            urls.push(url);
            if (url.includes(`/${gemini.modelo}:`)) return respostaHttp(503, { error: { message: 'high demand' } });
            return respostaHttp(200, { candidates: [{ content: { parts: [{ text: 'Sem problemas relevantes.' }] } }] });
        },
        async (ms) => esperas.push(ms),
    );
    if (antes === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = antes;
    assert.equal(r.ok, true);
    assert.ok(r.modelo.includes(gemini.alternativo));
    assert.equal(urls.length, ia.ESPERAS_REPETICAO.length + 2);
    assert.deepEqual(esperas, ia.ESPERAS_REPETICAO);
});

test('consultar não repete erros definitivos, como uma chave inválida', async () => {
    const antes = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'teste';
    let chamadas = 0;
    const r = await ia.consultar(
        gemini,
        's',
        'c',
        async () => {
            chamadas++;
            return respostaHttp(401, { error: { message: 'Invalid API Key' } });
        },
        async () => {},
    );
    if (antes === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = antes;
    assert.equal(chamadas, 1);
    assert.match(r.texto, /401/);
});

test('sem texto na resposta, o aviso explica o finishReason Gemini', async () => {
    const antes = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'teste';
    const r = await ia.consultar(gemini, 's', 'c', async () =>
        respostaHttp(200, { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [] } }] }),
    );
    if (antes === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = antes;
    assert.equal(r.ok, false);
    assert.match(r.texto, /MAX_TOKENS/);
});

test('com o diff cortado, a IA é avisada para não acusar o que não vê', () => {
    assert.match(ia.instrucoes('', true, true), /diff foi cortado/);
    assert.doesNotMatch(ia.instrucoes('', true, false), /diff foi cortado/);
});

test('se o Gemini esgotar o tempo, tenta o modelo alternativo sem repetir o mesmo', async () => {
    const antes = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'teste';
    const urls = [];
    const r = await ia.consultar(
        gemini,
        's',
        'c',
        async (url) => {
            urls.push(url);
            if (url.includes(`/${gemini.modelo}:`)) throw new Error('The operation was aborted due to timeout');
            return respostaHttp(200, { candidates: [{ content: { parts: [{ text: 'ok' }] } }] });
        },
        async () => {},
    );
    if (antes === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = antes;
    assert.equal(r.ok, true);
    assert.ok(r.modelo.includes(gemini.alternativo));
    assert.equal(urls.length, 2);
});

test('a revisão cobre arquitectura, persistência, compatibilidade e equilíbrio', () => {
    const texto = ia.instrucoes('defaults em aplicarCompatibilidade()', false);
    assert.match(texto, /revisão independente/);
    assert.match(texto, /persistência, defaults e compatibilidade/);
    assert.match(texto, /regressões de arquitectura/);
    assert.match(texto, /aleatoriedade e equilíbrio/);
    assert.match(texto, /Crítica, Alta, Média ou Baixa/);
    assert.match(texto, /BLOQUEAR/);
    assert.match(texto, /APROVAR COM NOTAS/);
});

test('o workflow CI termina limpo e sem bloco residual duplicado', () => {
    const ci = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'ci.yml'), 'utf8');
    assert.ok(ci.trimEnd().endsWith('artifact_name: github-pages-${{ github.run_attempt }}'));
    assert.doesNotMatch(ci, /\\\\t' read -r JOB_ID|LOGS DAS VALIDAÇÕES FALHADAS[\\s\\S]*?\\n  publicar:/);
});

test('Gemini só revê depois de Node/Biome/simulação e Chromium', () => {
    const ci = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'ci.yml'), 'utf8');
    const inicio = ci.indexOf('  revisao_ia:\n');
    const fim = ci.indexOf('\n  publicar:', inicio);
    const job = inicio >= 0 && fim > inicio ? ci.slice(inicio, fim) : '';
    assert.ok(job, 'Job revisao_ia não encontrado');
    assert.ok(job.includes('needs: [testes, browser]'));
    assert.ok(job.includes('always()'));
    assert.ok(job.includes('Recolher resultados e logs de todas as validações'));
    assert.ok(job.includes('--job "$JOB_ID" --log-failed'));
    assert.ok(job.includes('.databaseId'));
    assert.ok(job.includes('CI_RESULT_FILE:'));
    assert.ok(job.includes('run: node tools/revisao-ia.js'));
    assert.ok(job.includes('GEMINI_API_KEY:'));
    assert.ok(!job.includes('GROQ_API_KEY'));
    assert.ok(!job.includes('Groq'));
});

test('a revisão IA recebe resultados CI e dá prioridade aos erros reais', () => {
    const revisao = fs.readFileSync(path.join(__dirname, '..', 'tools', 'revisao-ia.js'), 'utf8');
    assert.match(revisao, /resultados dos jobs de validação executados para o SHA exacto/);
    assert.match(revisao, /Se houver falhas, começa por diagnosticar cada validação falhada/);
    assert.match(revisao, /CI_SHA/);
    assert.match(revisao, /resultados_ci/);
});

test('a revisão IA manual só testa a ligação e não revê PR antes da CI', () => {
    const workflow = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'revisao-pr.yml'), 'utf8');
    assert.match(workflow, /workflow_dispatch/);
    assert.doesNotMatch(workflow, /^ {2}pull_request:/m);
    assert.match(workflow, /--testar-ligacao/);
});
