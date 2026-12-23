// Verifica o contrato da revisão técnica Gemini executada após as validações da CI.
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
