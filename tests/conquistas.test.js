// Testes das medalhas (js/conquistas.js, data/conquistas.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { carregarJogo } = require('../tools/carregar-jogo.js');

test('as medalhas têm textos e ids únicos, e só leem o estado', () => {
    const j = carregarJogo({ semente: 2 });
    const lista = j.correr('CONQUISTAS');
    assert.equal(new Set(lista.map((c) => c.id)).size, lista.length);
    for (const c of lista) assert.ok(c.emoji && c.nome && c.como && c.frase && typeof c.ganha === 'function', c.id);
    j.correr('var rel = simularTurnoCompleto()');
    const antes = j.correr('JSON.stringify([state, rel])');
    j.correr('conquistasDoTurno(rel, {})');
    assert.equal(j.correr('JSON.stringify([state, rel])'), antes);
});

test('as opções de histórias citadas nas medalhas existem', () => {
    const j = carregarJogo();
    const fonte = fs.readFileSync(path.join(__dirname, '..', 'data', 'conquistas.js'), 'utf8');
    const citadas = [...fonte.matchAll(/escolheuNesteTurno\(r, '([^']+)', '([^']+)'\)/g)];
    assert.equal(citadas.length, 3);
    for (const [, id, opcao] of citadas) {
        const opcoes = j.correr(`Object.values(definicaoHistoria('${id}').cenas).flatMap((c) => c.opcoes.map((o) => o.rotulo))`);
        assert.ok([...opcoes].includes(opcao), `${id}: ${opcao}`);
    }
});

test('cada medalha ganha-se uma só vez e fica guardada com a data e o hospital', () => {
    const j = carregarJogo({ semente: 2 });
    const primeiro = j.correr("registarConquistas(simularTurnoCompleto(), '2027-01-02').map((c) => c.id)");
    assert.ok([...primeiro].includes('primeiro-turno'));
    assert.equal(j.correr("lerConquistas()['primeiro-turno'].data"), '2027-01-02');
    const segundo = j.correr('registarConquistas(simularTurnoCompleto()).map((c) => c.id)');
    assert.ok(![...segundo].includes('primeiro-turno'));
});

test('as condições acertam nos casos que descrevem', () => {
    const j = carregarJogo({ semente: 2 });
    j.correr('var rel = simularTurnoCompleto()');
    const ganha = (id, preparar) => {
        j.correr(`var copia = JSON.stringify(state); var r2 = JSON.parse(JSON.stringify(rel)); ${preparar}`);
        const sim = j.correr(`CONQUISTAS.find((c) => c.id === '${id}').ganha(r2, state)`);
        j.correr('Object.assign(state, JSON.parse(copia))');
        return sim;
    };
    const casos = {
        'no-vermelho': 'state.budget = -1',
        milhao: 'state.budget = 1000000',
        enchente: 'r2.indicadores.chegadas = 300',
        'laranjas-rapidos': 'state.turnCount = 20; r2.indicadores.chegadas = 200; r2.indicadores.tempos.laranja = 12',
        'todas-as-obras': 'state.obras.feitas = Object.keys(OBRAS_GRANDES)',
        campeao: 'r2.liga.fimDeMes = { posicao: 1, total: 6 }',
        lanterna: 'r2.liga.fimDeMes = { posicao: 6, total: 6 }',
        'bom-vizinho': 'state.rede.vizinhos[0].relacao = 80',
        'persona-non-grata': 'state.rede.vizinhos[0].relacao = 15',
        'fim-de-crise': "r2.historias = [{ id: 'mala-abandonada', opcao: 'x', continua: false, automatico: false }]",
        'todas-as-crises': 'for (const c of CRISES) state.historias.vistas[c.id] = 1',
        consoada:
            "state.turnCount = Array.from({ length: 168 }, (_, t) => t).find((t) => epocasDoTurno(t).some((e) => e.id === 'consoada')) + 1",
        'desafio-perfeito': 'r2.desafioDia = { resultado: { metas: [true, true, true, true, true] }, registo: { sequencia: 1 } }',
        'sete-dias': 'r2.desafioDia = { resultado: { metas: [false] }, registo: { sequencia: 7 } }',
        despedido: 'r2.tutela = { fimDeEpoca: { despedido: true, cumpridos: 0, total: 5 } }',
        'epoca-completa': 'r2.tutela = { fimDeEpoca: { despedido: false, cumpridos: 5, total: 5 } }',
    };
    for (const [id, preparar] of Object.entries(casos)) {
        assert.equal(ganha(id, preparar), true, id);
        assert.equal(ganha(id, ''), false, `${id} sem motivo`);
    }
});

test('uma gravação de medalhas estragada não parte o jogo', () => {
    const j = carregarJogo();
    j.correr("localStorage.setItem('sns_conquistas', '[1,2')");
    assert.equal(j.correr('JSON.stringify(lerConquistas())'), '{}');
});
