// Testes determinísticos dos acontecimentos operacionais existentes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

function aplicarEvento(j, id) {
    return j.correr(`EVENTOS.find((evento) => evento.id === '${id}').aplicar(state)`);
}

test('acidente múltiplo contabiliza as quatro chegadas e entradas nas salas', () => {
    const j = carregarJogo();
    const chegadas = j.state.turno.chegadas;
    aplicarEvento(j, 'acidente-multiplo');
    assert.equal(j.state.rooms.reanima.current, 2);
    assert.equal(j.state.rooms.laranja.current, 2);
    assert.equal(j.state.turno.chegadas, chegadas + 4);
    assert.equal(j.state.turno.entradas.reanima, 2);
    assert.equal(j.state.turno.entradas.laranja, 2);
});

test('inspeção IGAS regista situação MCDT e stock sem alterar o circuito', () => {
    const j = carregarJogo();
    j.state.mcdt.fila.push({ id: 1, alertaAtraso: true });
    j.state.upgrades.pharmaStock = 35;
    const reputacao = j.state.reputation;
    aplicarEvento(j, 'inspecao-igas');
    assert.equal(j.state.reputation, Math.min(100, reputacao + 2));
    assert.equal(j.state.mcdt.fila.length, 1);
    assert.match(j.logs.at(-1).msg, /1 pedido\(s\) MCDT pendente\(s\), 1 com atraso/);
    assert.match(j.logs.at(-1).msg, /stock da farmácia 35%/);
});

test('a fase 9 não acrescenta sorteios à lista de eventos aleatórios', () => {
    const j = carregarJogo();
    assert.deepEqual(Array.from(j.correr('EVENTOS.map((evento) => evento.id)')), ['acidente-multiplo', 'inspecao-igas']);
});
