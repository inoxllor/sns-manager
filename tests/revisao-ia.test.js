// Testes da revisão automática de PRs (tools/revisao-ia.js), sem chamar as APIs.
const test = require('node:test');
const assert = require('node:assert/strict');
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
const groq = ia.FORNECEDORES.find((f) => f.id === 'groq');

test('filtrarDiff tira o package-lock.json e mantém o código', () => {
    const { diff, ignorados } = ia.filtrarDiff(DIFF);
    assert.deepEqual(ignorados, ['package-lock.json']);
    assert.match(diff, /js\/regras\.js/);
    assert.doesNotMatch(diff, /package-lock/);
});

test('cortar só corta acima do limite e avisa', () => {
    assert.deepEqual(ia.cortar('abc', 10), { texto: 'abc', cortado: false });
    const r = ia.cortar('x'.repeat(50), 10);
    assert.equal(r.cortado, true);
    assert.match(r.texto, /40 caracteres omitidos/);
});

test('o Groq recebe menos diff do que o Gemini (quota grátis pequena)', () => {
    assert.ok(ia.LIMITE_DIFF.groq < ia.LIMITE_DIFF.gemini);
});

test('as instruções tratam o diff como não fidedigno e incluem as regras do AGENTS.md', () => {
    const texto = ia.instrucoes('usar aleatorio()', false);
    assert.match(texto, /NÃO FIDEDIGNOS/);
    assert.match(texto, /usar aleatorio\(\)/);
    assert.match(texto, /português europeu/);
});

test('montarPedido usa o formato certo de cada API, com a chave só no cabeçalho', () => {
    const g = ia.montarPedido(gemini, 'CHAVE', 'sis', 'diff');
    assert.match(g.url, /generativelanguage\.googleapis\.com\/v1beta\/models\/.+:generateContent$/);
    assert.equal(g.headers['x-goog-api-key'], 'CHAVE');
    assert.equal(g.body.systemInstruction.parts[0].text, 'sis');
    assert.doesNotMatch(g.url, /CHAVE/);

    const q = ia.montarPedido(groq, 'CHAVE', 'sis', 'diff');
    assert.equal(q.url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(q.headers.Authorization, 'Bearer CHAVE');
    assert.equal(q.body.messages[0].role, 'system');
});

test('extrairTexto lê as respostas dos dois formatos e salta o raciocínio do Gemini', () => {
    const rg = { candidates: [{ content: { parts: [{ text: 'pensei', thought: true }, { text: 'Sem problemas relevantes.' }] } }] };
    assert.equal(ia.extrairTexto(gemini, rg), 'Sem problemas relevantes.');
    assert.equal(ia.extrairTexto(groq, { choices: [{ message: { content: ' ok ' } }] }), 'ok');
    assert.equal(ia.extrairTexto(groq, {}), '');
});

test('consultar sem chave não chama a API e explica que falta o secret', async () => {
    const antes = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    let chamada = false;
    const r = await ia.consultar(groq, 's', 'c', async () => {
        chamada = true;
    });
    if (antes !== undefined) process.env.GROQ_API_KEY = antes;
    assert.equal(chamada, false);
    assert.equal(r.ok, false);
    assert.match(r.texto, /GROQ_API_KEY/);
});

test('consultar transforma erros HTTP num aviso, sem lançar', async () => {
    const antes = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = 'teste';
    const r = await ia.consultar(
        groq,
        's',
        'c',
        async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'Rate limit' } }) }),
        async () => {},
    );
    if (antes === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = antes;
    assert.equal(r.texto, 'Pedido falhou (HTTP 429): Rate limit');
});

test('montarComentario começa pelo marcador e diz que não bloqueia o merge', () => {
    const corpo = ia.montarComentario(
        [
            { nome: 'Gemini', modelo: 'm', papel: 'p', ok: true, texto: 'Tudo bem.', cortado: false },
            { nome: 'Groq', modelo: 'm', papel: 'p', ok: false, texto: 'Secret em falta', cortado: true },
        ],
        { sha: 'abcdef123456', ignorados: ['package-lock.json'] },
    );
    assert.ok(corpo.startsWith(ia.MARCADOR));
    assert.match(corpo, /Não bloqueiam o merge/);
    assert.match(corpo, /`abcdef1`/);
    assert.match(corpo, /> ⚠️ Secret em falta/);
    assert.match(corpo, /foi cortado/);
});

function respostaHttp(status, json) {
    return { ok: status >= 200 && status < 300, status, json: async () => json };
}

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
    assert.equal(r.modelo, gemini.alternativo);
    assert.equal(urls.length, ia.ESPERAS_REPETICAO.length + 2);
    assert.deepEqual(esperas, ia.ESPERAS_REPETICAO);
});

test('consultar não repete erros definitivos (ex.: chave inválida)', async () => {
    const antes = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = 'teste';
    let chamadas = 0;
    const r = await ia.consultar(
        groq,
        's',
        'c',
        async () => {
            chamadas++;
            return respostaHttp(401, { error: { message: 'Invalid API Key' } });
        },
        async () => {},
    );
    if (antes === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = antes;
    assert.equal(chamadas, 1);
    assert.match(r.texto, /401/);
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
    assert.equal(r.modelo, gemini.alternativo);
    assert.equal(urls.length, 2);
});

test('o OpenRouter usa a API compatível com OpenAI, sem opções próprias do Groq, e mostra o modelo escolhido', async () => {
    const openrouter = ia.FORNECEDORES.find((f) => f.id === 'openrouter');
    const p = ia.montarPedido(openrouter, 'CHAVE', 'sis', 'diff');
    assert.equal(p.url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(p.body.model, 'meta-llama/llama-3.3-70b-instruct:free');
    assert.deepEqual(p.body.models, ['meta-llama/llama-3.3-70b-instruct:free', 'google/gemini-2.0-flash-exp:free']);
    assert.deepEqual(p.body.provider, { allow_fallbacks: true, sort: 'throughput' });
    assert.equal(p.body.reasoning_effort, undefined);
    assert.equal(p.body.extra_body, undefined);
    assert.equal(ia.montarPedido(groq, 'C', 's', 'd').body.reasoning_effort, 'low');

    const antes = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = 'teste';
    const r = await ia.consultar(openrouter, 's', 'c', async () =>
        respostaHttp(200, { model: 'qualquer/modelo:free', choices: [{ message: { content: 'ok' } }] }),
    );
    if (antes === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = antes;
    assert.equal(r.ok, true);
    assert.equal(r.modelo, 'meta-llama/llama-3.3-70b-instruct:free → qualquer/modelo:free');
});

test('fornecedores ignorados do OpenRouter removem espaços e entradas vazias', () => {
    assert.deepEqual(ia.fornecedoresIgnorados('provider-a, provider-b ,,  '), ['provider-a', 'provider-b']);
    assert.deepEqual(ia.fornecedoresIgnorados(' , , '), []);
    const openrouter = ia.FORNECEDORES.find((f) => f.id === 'openrouter');
    assert.equal(openrouter.provider.ignore, undefined);
});

test('sem texto na resposta, o aviso diz porquê (finish_reason e modelo)', async () => {
    const openrouter = ia.FORNECEDORES.find((f) => f.id === 'openrouter');
    assert.equal(ia.montarPedido(openrouter, 'C', 's', 'd').body.max_tokens, 6000);
    const antes = process.env.OPENROUTER_API_KEY;
    process.env.OPENROUTER_API_KEY = 'teste';
    const r = await ia.consultar(openrouter, 's', 'c', async () =>
        respostaHttp(200, { model: 'x/y:free', choices: [{ finish_reason: 'length', message: { content: '' } }] }),
    );
    if (antes === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = antes;
    assert.equal(r.ok, false);
    assert.match(r.texto, /fim: length, modelo: x\/y:free/);
});
