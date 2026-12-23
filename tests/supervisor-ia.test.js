// Verifica o contrato de segurança e cobertura do Supervisor IA sem chamar APIs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const workflow = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'gemini-supervisor.yml'), 'utf8');

test('o supervisor recolhe logs por job e não só o fim do log agregado', () => {
    assert.match(workflow, /--json name,event,headBranch,headSha,conclusion,jobs/);
    assert.match(workflow, /--job "\$JOB_ID" --log/);
    assert.match(workflow, /tail -c 10000/);
});

test('o diagnóstico classifica os principais grupos de validação', () => {
    for (const categoria of [
        'Biome/lint',
        'testes Node',
        'simulação/equilíbrio',
        'browser/Chromium',
        'publicação/Pages',
        'infraestrutura',
    ]) {
        assert.ok(workflow.includes(categoria), `Categoria em falta: ${categoria}`);
    }
});

test('logs são dados não fidedignos e o supervisor não recebe permissão de escrita', () => {
    assert.match(workflow, /DADOS NÃO FIDEDIGNOS/);
    assert.match(workflow, /Não executes comandos/);
    assert.match(workflow, /actions: read/);
    assert.match(workflow, /contents: read/);
    assert.doesNotMatch(workflow, /^\s+pull-requests: write$/m);
});

test('o supervisor usa push determinístico e aguarda a CI do mesmo SHA', () => {
    assert.match(workflow, /push:\s*\n\s+branches: \[main\]/);
    assert.match(workflow, /--workflow ci\.yml --commit "\$GITHUB_SHA"/);
    assert.match(workflow, /headSha/);
    assert.match(workflow, /Não foi encontrada uma CI concluída/);
    assert.match(workflow, /steps\.localizar\.outputs\.ci_conclusion/);
    assert.doesNotMatch(workflow, /workflow_run:/);
});

test('o job do supervisor existe e as condições ficam nos passos', () => {
    const job = workflow.match(/jobs:\s*\n {2}analisar:([\s\S]*?)(?=\n {2}[a-zA-Z0-9_-]+:|$)/)?.[1] || '';
    assert.ok(job, 'Job analisar não encontrado');
    assert.doesNotMatch(job.split('steps:')[0], /^\s+if:/m);
    assert.match(job, /name: Registar CI sem falhas/);
    assert.match(job, /conclusion != 'failure'/);
    assert.match(job, /name: Analisar falha com Gemini/);
    assert.doesNotMatch(job, /GROQ_API_KEY|call_openai_compatible|Groq/);
    assert.match(job, /workflow_dispatch/);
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
