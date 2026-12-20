#!/usr/bin/env node
// Simula vários turnos sem browser e imprime um resumo em texto (uma linha por turno).
// Serve para equilibrar o jogo lendo poucas linhas em vez de jogar ou ver capturas.
//
// Uso: node tools/simular.js [--turnos 20] [--semente 1] [--json]
//      npm run simular -- --turnos 10 --semente 7

const { carregarJogo } = require('./carregar-jogo.js');

function opcao(nome, omissao) {
    const i = process.argv.indexOf(`--${nome}`);
    return i === -1 ? omissao : process.argv[i + 1];
}

const turnos = Number(opcao('turnos', 20));
const semente = Number(opcao('semente', 1));
const emJson = process.argv.includes('--json');

const jogo = carregarJogo({ semente });
const linhas = [];
for (let t = 1; t <= turnos; t++) {
    const r = jogo.simularTurnoCompleto();
    const s = jogo.state;
    const fadigaMedia = s.staff.reduce((a, p) => a + p.fatigue, 0) / s.staff.length;
    linhas.push({
        turno: t,
        altas: s.turno.altas,
        internados: s.turno.internados,
        mortes: s.turno.criticosPerdidos,
        espera: s.flow.admissao + s.flow.triagem,
        receita: r.receitaTotal,
        custos: r.custosTotal,
        saldo: r.saldoTurno,
        tesouraria: s.budget,
        reputacao: Math.round(s.reputation),
        fadiga: Math.round(fadigaMedia),
        passos: r.passos,
    });
}

if (emJson) {
    console.log(JSON.stringify(linhas, null, 2));
} else {
    const cab = ['turno', 'altas', 'internados', 'mortes', 'espera', 'saldo', 'tesouraria', 'reputacao', 'fadiga'];
    console.log(`Simulação: ${turnos} turnos, semente ${semente}, equipa inicial`);
    console.log(cab.map((c) => c.padStart(11)).join(''));
    for (const l of linhas) console.log(cab.map((c) => String(l[c]).padStart(11)).join(''));
    const soma = (k) => linhas.reduce((a, l) => a + l[k], 0);
    console.log(`Total: ${soma('altas')} altas, ${soma('internados')} internamentos, ${soma('mortes')} mortes, saldo €${soma('saldo')}`);
}
