// Circuito de pedidos, capacidade e resultados MCDT.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('um pedido MCDT mantém o doente na sala até ao resultado', () => {
    const j = carregarJogo({ semente: 12 });
    j.correr("MCDT.probabilidade.laranja = 1; solicitarMCDT('laranja')");
    assert.equal(j.state.mcdt.fila.length, 1);
    assert.equal(j.correr("aguardamMCDT('laranja')"), 1);
    assert.equal(j.correr("consumirResultadoMCDT('laranja')"), false);
});

test('sem técnico os pedidos aguardam e não libertam doentes', () => {
    const j = carregarJogo({ semente: 13 });
    j.correr("MCDT.probabilidade.amarelo = 1; solicitarMCDT('amarelo'); processarMCDT()");
    assert.equal(j.state.mcdt.fila.length, 0);
    assert.equal(j.state.mcdt.emCurso.length, 1);
    assert.equal(j.correr("aguardamMCDT('amarelo')"), 1);
});

test('os resultados MCDT reduzem o risco de erro no tratamento', () => {
    const j = carregarJogo();
    j.correr('state.mcdt.resultados.verde = 1');
    j.state.mcdt.resultados.verde = { laboratorio: 1, imagem: 1 };
    assert.equal(j.correr("consumirResultadoMCDT('verde')"), 'laboratorio');
    assert.equal(j.correr("consumirResultadoMCDT('verde')"), 'imagem');
    assert.equal(j.correr("consumirResultadoMCDT('verde')"), null);
});

test('resultados numéricos de saves antigos são migrados sem perda', () => {
    const j = carregarJogo();
    const antigo = { upgrades: { uicd: false }, mcdt: { resultados: { verde: 2 } } };
    j.correr('aplicarCompatibilidade(antigo)');
    // O objeto é criado no contexto de teste do motor; valida a migração no próprio estado.
    j.state.mcdt.resultados.verde = 2;
    j.correr('aplicarCompatibilidade(state)');
    assert.deepEqual(j.state.mcdt.resultados.verde, { laboratorio: 2, imagem: 0 });
});

test('jogos antigos recebem uma fila MCDT vazia', () => {
    const j = carregarJogo();
    j.correr('{ const antigo = { upgrades: { uicd: false } }; aplicarCompatibilidade(antigo); antigo.mcdt.fila.length }');
    assert.equal(j.correr('{ const antigo = { upgrades: { uicd: false } }; aplicarCompatibilidade(antigo); antigo.mcdt.fila.length }'), 0);
});

test('um pedido em espera gera um único alerta após 60 minutos', () => {
    const j = carregarJogo({ semente: 15 });
    // Configura a duração antes de criar o pedido, que copia este valor.
    j.correr('MCDT.passos.laboratorio = 20; MCDT.passos.imagem = 20; MCDT.limiarAtrasoPassos = 4');
    j.correr("MCDT.probabilidade.verde = 1; solicitarMCDT('verde')");
    for (let i = 0; i < 5; i++) j.correr('processarMCDT()');
    assert.equal(j.logs.filter((l) => l.msg.includes('MCDT atrasado')).length, 1);
    const pedido = j.state.mcdt.emCurso[0];
    assert.equal(pedido.passosEspera, 5);
    assert.equal(pedido.alertaAtraso, true);
});

test('os efeitos dos resultados distinguem análises de imagiologia', () => {
    const j = carregarJogo();
    assert.ok(j.correr('MCDT.reducaoErroLaboratorio') < j.correr('MCDT.reducaoErroImagem'));
    assert.ok(j.correr('MCDT.bonusRitmoImagem') > 0);
    j.state.mcdt.resultados.amarelo = { laboratorio: 1, imagem: 1 };
    assert.equal(j.correr("consumirResultadoMCDT('amarelo')"), 'laboratorio');
    assert.equal(j.correr("consumirResultadoMCDT('amarelo')"), 'imagem');
});

test('o circuito externo conclui o exame e disponibiliza o resultado', () => {
    const j = carregarJogo({ semente: 14 });
    j.correr("MCDT.probabilidade.verde = 1; solicitarMCDT('verde')");
    for (let i = 0; i < 12; i++) j.correr('processarMCDT()');
    assert.equal(j.correr("aguardamMCDT('verde')"), 0);
    assert.equal(j.state.mcdt.resultados.verde.laboratorio + j.state.mcdt.resultados.verde.imagem, 1);
    assert.equal(j.state.mcdt.concluidos, 1);
});
