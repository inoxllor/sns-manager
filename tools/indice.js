#!/usr/bin/env node
// Gera um índice compacto de funções e constantes de topo em js/ e data/.
// Serve para saltar direto à linha certa sem abrir ficheiros inteiros (poupa tokens).
//
// Uso:
//   npm run indice
//   node tools/indice.js js/regras.js
//   node tools/indice.js data/

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.join(__dirname, '..');
const PASTAS = ['data', 'js'];

/** Extrai declarações de topo (linha sem indentação) de um ficheiro JS clássico. */
function extrairSimbolos(conteudo) {
    const linhas = conteudo.split(/\r?\n/);
    const simbolos = [];
    for (let i = 0; i < linhas.length; i++) {
        const linha = linhas[i];
        const mFn = linha.match(/^(async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/);
        if (mFn) {
            const args = mFn[3].trim();
            simbolos.push({ linha: i + 1, tipo: 'function', assinatura: `${mFn[1] || ''}function ${mFn[2]}(${args})` });
            continue;
        }
        const mVar = linha.match(/^(const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/);
        if (mVar) {
            simbolos.push({ linha: i + 1, tipo: mVar[1], assinatura: `${mVar[1]} ${mVar[2]}` });
        }
    }
    return { totalLinhas: linhas.length, simbolos };
}

/** Lista os ficheiros .js de data/ e js/, opcionalmente filtrados por prefixo. */
function listarFicheiros(raiz = RAIZ, filtro = '') {
    const norm = filtro.replace(/\\/g, '/').replace(/^\.\//, '');
    const out = [];
    for (const pasta of PASTAS) {
        const dir = path.join(raiz, pasta);
        if (!fs.existsSync(dir)) continue;
        const nomes = fs
            .readdirSync(dir)
            .filter((f) => f.endsWith('.js'))
            .sort();
        for (const nome of nomes) {
            const rel = `${pasta}/${nome}`;
            if (!norm || rel === norm || rel.startsWith(norm)) out.push(rel);
        }
    }
    return out;
}

/** Gera o índice em texto compacto para todos os ficheiros selecionados. */
function gerarIndice(raiz = RAIZ, filtro = '') {
    const ficheiros = listarFicheiros(raiz, filtro);
    if (ficheiros.length === 0) return `Sem ficheiros correspondentes a "${filtro}".`;
    const linhas = ['# Índice do código (data/ e js/)'];
    for (const rel of ficheiros) {
        const conteudo = fs.readFileSync(path.join(raiz, rel), 'utf8');
        const { totalLinhas, simbolos } = extrairSimbolos(conteudo);
        linhas.push(`${rel} (${totalLinhas} linhas)`);
        for (const s of simbolos) {
            linhas.push(`  L${s.linha} ${s.assinatura}`);
        }
    }
    return linhas.join('\n');
}

if (require.main === module) {
    const filtro = process.argv[2] || '';
    console.log(gerarIndice(RAIZ, filtro));
}

module.exports = { extrairSimbolos, listarFicheiros, gerarIndice, RAIZ };
