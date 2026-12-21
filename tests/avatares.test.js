// Testes dos avatares em pixel art (js/avatares.js). É código de interface sem DOM no
// gerador, por isso carrega-se à parte, sem o motor.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function carregarAvatares() {
    const contexto = { NUM_AVATARES: 64 };
    vm.createContext(contexto);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'avatares.js'), 'utf8'), contexto);
    return contexto;
}

test('todos os avatares do menu são diferentes', () => {
    const a = carregarAvatares();
    const svgs = new Set();
    for (let i = 0; i < 64; i++) svgs.add(a.gerarPixelAvatarSVG(i));
    assert.equal(svgs.size, 64);
});

test('o mesmo índice dá sempre o mesmo avatar e a roupa segue o papel', () => {
    const a = carregarAvatares();
    assert.equal(a.gerarPixelAvatarSVG(7, 'medico'), a.gerarPixelAvatarSVG(7, 'medico'));
    assert.notEqual(a.gerarPixelAvatarSVG(7, 'medico'), a.gerarPixelAvatarSVG(7, 'enfermeiro'));
    assert.equal(a.tracosAvatar(3, 'medico').tipoRoupa, 'bata');
    assert.equal(a.tracosAvatar(3).tipoRoupa, 'fato');
});

test('os traços variam: vários penteados, peles e cabelos nos primeiros 64', () => {
    const a = carregarAvatares();
    const t = Array.from({ length: 64 }, (_, i) => a.tracosAvatar(i));
    assert.ok(new Set(t.map((x) => x.penteado)).size >= 8);
    assert.ok(new Set(t.map((x) => x.pele)).size >= 6);
    assert.ok(new Set(t.map((x) => x.cabelo)).size >= 8);
});
