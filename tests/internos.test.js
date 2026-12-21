// Testes do internato médico (js/internos.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('o primeiro concurso abre ao desbloquear o internato e repete-se a cada semana', () => {
    const j = carregarJogo({ semente: 1 });
    j.correr('state.progressao.turnosSeguros = 7; state.turnCount = 1; atualizarProgressaoTurno()');
    assert.equal(j.correr("sistemaDesbloqueado('internato')"), true);
    assert.equal(j.correr('processarInternato()'), 2);
    assert.equal(j.state.internato.vagas.length, 2);
    assert.equal(j.state.internato.proximoConcurso, 15);
    for (let t = 2; t < 15; t++) {
        j.correr(`state.turnCount = ${t}`);
        assert.equal(j.correr('processarInternato()'), 0);
    }
    j.correr('state.turnCount = 15');
    assert.equal(j.correr('processarInternato()'), 2);
});

test('internos são médicos baratos, fracos e com muito potencial, e não gastam números aleatórios', () => {
    const j = carregarJogo();
    const antes = j.correr('aleatorio()');
    const k = carregarJogo();
    const i = k.correr('gerarInterno(500)');
    assert.equal(k.correr('aleatorio()'), antes);
    assert.equal(i.role, 'medico');
    assert.equal(i.interno, true);
    assert.ok(i.salary <= 190);
    assert.ok(k.correr('notaGlobal(gerarInterno(500))') <= 10);
    assert.ok(i.potencial - k.correr('somaAtributos(gerarInterno(500))') >= 14);
    assert.deepEqual(k.correr('gerarInterno(500)'), i);
});

test('aceitar um interno: entra na equipa, conta o internato e evolui ao dobro', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('internato'); processarInternato()");
    const id = j.state.internato.vagas[0].id;
    const orc = j.state.budget;
    assert.equal(j.correr(`aceitarInterno(${id}).ok`), true);
    assert.equal(j.state.budget, orc - 500);
    assert.equal(j.state.internato.vagas.length, 1);
    const p = `state.staff.find((s) => s.id === ${id})`;
    assert.equal(j.correr(`${p}.internatoAte`), 8 * 14);
    j.correr(`${p}.progresso = 0; ${p}.horasTrabalhadas = 30`);
    assert.equal(j.correr('evoluirProfissionais()').length, 1); // 30 h × 2 = 60 h = 1 ponto
    assert.equal(j.correr(`aceitarInterno(${id}).motivo`), 'indisponivel');
});

test('sem especialista no sector o interno rende 70%', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('internato'); processarInternato()");
    const id = j.state.internato.vagas[0].id;
    j.correr(
        `aceitarInterno(${id}); { const p = state.staff.find((s) => s.id === ${id}); p.assignedSector = 'amarelo'; p.semana = state.staff.find((s) => s.assignedSector === 'amarelo').semana.slice(); }`,
    );
    const p = `state.staff.find((s) => s.id === ${id})`;
    j.correr('garantirEscala()');
    assert.equal(j.correr(`fatorTutoria(${p}, 'amarelo')`), 1); // o Dr. Rodrigo Neves está lá
    j.correr("state.staff.find((s) => s.id === 3).assignedSector = 'verde'");
    assert.equal(j.correr(`fatorTutoria(${p}, 'amarelo')`), 0.7);
    assert.equal(j.correr("fatorTutoria(state.staff[0], 'reanima')"), 1); // especialistas: sem efeito
});

test('no fim do internato fica como especialista ou, desmotivado, sai', () => {
    const j = carregarJogo();
    j.correr("state.progressao.desbloqueados.push('internato'); processarInternato()");
    const [a, b] = j.state.internato.vagas.map((v) => v.id);
    j.correr(`aceitarInterno(${a}); aceitarInterno(${b})`);
    j.correr(`state.staff.find((s) => s.id === ${b}).moral = 10; state.turnCount = 8 * 14`);
    const r = j.correr('concluirInternatos()');
    assert.equal(r.especialistas.length, 1);
    assert.equal(r.saidas.length, 1);
    const esp = j.state.staff.find((s) => s.id === a);
    assert.equal(esp.interno, false);
    assert.ok(esp.salary >= j.correr(`valorMercado(state.staff.find((s) => s.id === ${a}))`));
});

test('formação de internos custa metade; jogo gravado recebe o internato vazio', () => {
    const j = carregarJogo();
    const normal = j.correr("custoFormacao({ atributos: { tecnica: 10 } }, 'tecnica')");
    assert.equal(j.correr("custoFormacao({ interno: true, atributos: { tecnica: 10 } }, 'tecnica')"), Math.round(normal / 2));
    const s = j.correr('aplicarCompatibilidade({})');
    assert.deepEqual([...s.internato.vagas], []);
    assert.equal(s.internato.proximoConcurso, 0);
});
