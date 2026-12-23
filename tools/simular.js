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
// --gestor: liga a escala automática (folgas aos cansados), como faria um jogador atento
const gestor = process.argv.includes('--gestor');

const jogo = carregarJogo({ semente });
if (gestor) jogo.correr('state.escalaAuto = true');
const linhas = [];
for (let t = 1; t <= turnos; t++) {
    const horaInicio = jogo.horaInicioTurno();
    const r = { ...jogo.simularTurnoCompleto(), horaInicio };
    const s = jogo.state;
    linhas.push({
        turno: t,
        hora: `${String(r.horaInicio).padStart(2, '0')}h`,
        altas: s.turno.altas,
        internados: s.turno.internados,
        mortes: s.turno.criticosPerdidos,
        erros: r.eventosAdversos,
        espera: s.flow.admissao + s.flow.triagem,
        tTriagem: r.tempos.triagem ?? '-',
        tLaranja: r.tempos.laranja ?? '-',
        tAmarelo: r.tempos.amarelo ?? '-',
        tVerde: r.tempos.verde ?? '-',
        receita: r.receitaTotal,
        custos: r.custosTotal,
        saldo: r.saldoTurno,
        tesouraria: s.budget,
        reputacao: Math.round(s.reputation),
        fadiga: r.fadigaFimTurno,
        servico: r.deServico,
        baixas: jogo.correr("state.staff.filter((p) => p.escala === 'baixa').length"),
        extra: r.horasExtra,
        farmacia: Math.round(s.upgrades.pharmaStock),
        cama: r.aguardamCama ?? 0,
        passos: r.passos,
        eficaz: Boolean(r.liga?.eficaz),
        posicaoLiga: r.liga?.posicao ?? null,
        mcdtAvaliados: s.mcdt.avaliados,
        mcdtConcluidos: s.mcdt.concluidos,
        mcdtFila: s.mcdt.fila.length,
        mcdtEmCurso: s.mcdt.emCurso.length,
        objetivosCumpridos: r.tutela?.fimDeEpoca?.cumpridos ?? null,
        confiancaTutela: s.tutela.confianca,
        despedido: s.tutela.despedido,
        staffFinal: s.staff.length,
    });
}

if (emJson) {
    console.log(JSON.stringify(linhas, null, 2));
} else {
    // t*: tempo médio em minutos por fila (triagem e cores); fadiga: média no fim do turno, antes do descanso
    const cab = [
        'turno',
        'hora',
        'altas',
        'intern',
        'mortes',
        'erros',
        'espera',
        'tTriagem',
        'tLaranja',
        'tAmarelo',
        'tVerde',
        'saldo',
        'reput',
        'fadiga',
        'servico',
        'baixas',
        'extra',
        'farmacia',
        'cama',
    ];
    console.log(`Simulação: ${turnos} turnos, semente ${semente}, equipa inicial${gestor ? ', escala automática' : ', sem gestão'}`);
    console.log(cab.map((c) => c.padStart(9)).join(''));
    for (const l of linhas)
        console.log(cab.map((c) => String(l[c === 'intern' ? 'internados' : c === 'reput' ? 'reputacao' : c]).padStart(9)).join(''));
    const soma = (k) => linhas.reduce((a, l) => a + l[k], 0);
    console.log(
        `Total: ${soma('altas')} altas, ${soma('internados')} internamentos, ${soma('mortes')} mortes, ${soma('erros')} erros, saldo €${soma('saldo')}`,
    );
}
