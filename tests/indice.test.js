// Testes do gerador de índice compacto (tools/indice.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const indice = require('../tools/indice.js');

test('extrairSimbolos captura funções e declarações de topo, ignorando linhas indentadas', () => {
    const codigo = [
        '// comentário',
        'const EQUIPA = [];',
        'function pessoalDoSector(sector) {',
        '    const interno = 1;',
        '    function auxiliar() {}',
        '    return interno;',
        '}',
        'async function carregarDados() {}',
        'let contador = 0;',
    ].join('\n');

    const r = indice.extrairSimbolos(codigo);
    assert.equal(r.totalLinhas, 9);
    assert.deepEqual(r.simbolos, [
        { linha: 2, tipo: 'const', assinatura: 'const EQUIPA' },
        { linha: 3, tipo: 'function', assinatura: 'function pessoalDoSector(sector)' },
        { linha: 8, tipo: 'function', assinatura: 'async function carregarDados()' },
        { linha: 9, tipo: 'let', assinatura: 'let contador' },
    ]);
});

test('gerarIndice lista ficheiros reais do projeto e respeita filtros', () => {
    const filtro = indice.gerarIndice(indice.RAIZ, 'js/rng.js');
    assert.match(filtro, /js\/rng\.js/);
    assert.match(filtro, /function aleatorio\(\)/);
    assert.match(filtro, /function definirSemente\(/);
    assert.doesNotMatch(filtro, /js\/regras\.js/);

    const vazio = indice.gerarIndice(indice.RAIZ, 'js/nao-existe.js');
    assert.match(vazio, /Sem ficheiros correspondentes/);
});
