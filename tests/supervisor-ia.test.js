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

test('o job do supervisor é sempre criado e as condições ficam nos passos', () => {
    const job = workflow.match(/jobs:\s*\n  analisar:([\s\S]*?)(?=\n  [a-zA-Z0-9_-]+:|$)/)?.[1] || '';
    assert.ok(job, 'Job analisar não encontrado');
    assert.doesNotMatch(job.split('steps:')[0], /^\s+if:/m);
    assert.match(job, /name: Registar CI sem falhas/);
    assert.match(job, /conclusion != 'failure'/);
    assert.match(job, /name: Analisar falha com Gemini e Groq/);
    assert.match(job, /workflow_dispatch.*workflow_run\.conclusion == 'failure'/s);
});
