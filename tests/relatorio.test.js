// Análise do turno (js/relatorio.js): medições, gargalo, causas e comparações fiáveis.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const limpo = (v) => JSON.parse(JSON.stringify(v));

test('os desfechos por sector somam os totais do turno', () => {
    for (const semente of [1, 7, 42]) {
        const j = carregarJogo({ semente });
        for (let i = 0; i < 6; i++) {
            const r = j.simularTurnoCompleto();
            const soma = (k) => r.analise.sectores.reduce((n, s) => n + s[k], 0);
            assert.equal(soma('altas'), j.state.turno.altas);
            assert.equal(soma('internados'), j.state.turno.internados);
            assert.equal(soma('mortes'), j.state.turno.criticosPerdidos);
            assert.equal(soma('erros'), j.state.turno.eventosAdversos);
            assert.equal(j.state.turno.medidas.passos, r.passos);
            assert.equal(r.analise.parcial, false);
            for (const s of r.analise.sectores)
                if (s.ocupacao !== null) assert.ok(s.ocupacao >= 0 && s.ocupacao <= 100, `${s.id} ${s.ocupacao}`);
        }
    }
});

test('medir o turno não gasta números aleatórios nem muda o estado do jogo', () => {
    const j = carregarJogo({ semente: 3 });
    j.correr('prepararTurno(); for (let i = 0; i < 10; i++) passoSimulacao()');
    const foto = () => j.correr('JSON.stringify({ ...state, turno: { ...state.turno, medidas: null } })');
    const antes = foto();
    j.correr('medirTurno()');
    assert.equal(foto(), antes);
    const seguinte = j.correr('aleatorio()');
    const k = carregarJogo({ semente: 3 });
    k.correr('prepararTurno(); for (let i = 0; i < 10; i++) passoSimulacao()');
    assert.equal(k.correr('aleatorio()'), seguinte);
});

// Um turno em que só o sector dado tem problemas
function analisarCom(preparar) {
    const j = carregarJogo();
    j.correr(`prepararTurno();
        state.turno.medidas.passos = 48;
        for (const s of Object.values(state.turno.medidas.sectores)) { s.lotacao = 480; s.equipa = 144; }
        ${preparar}`);
    return limpo(j.correr('analisarTurno({ tempos: temposMedios(), saldoTurno: 100, custosTotal: 1000, deServico: 5 })'));
}

test('sem pressão não há gargalo', () => {
    const a = analisarCom('');
    assert.equal(a.gargalo, null);
    assert.equal(a.resultado, 'bom');
    assert.equal(a.metas.length, 4);
});

test('o gargalo é o sector com mais pressão e a causa principal é a que os dados mostram', () => {
    const base = (id) =>
        `state.turno.espera.${id} = { minutos: 40000, saidas: 100 }; const s = state.turno.medidas.sectores.${id}; s.doentes = 400; s.cheia = 40;`;
    let a = analisarCom(`${base('laranja')} s.cama = 200;`);
    assert.equal(a.gargalo.id, 'laranja');
    assert.equal(a.gargalo.grave, true);
    assert.equal(a.gargalo.causas[0].id, 'camas');
    assert.equal(a.gargalo.causas[0].certeza, 'medido');
    assert.match(a.gargalo.causas[0].texto, /50%/);

    a = analisarCom(`${base('amarelo')} s.exame = 160; s.semEquipa = 24;`);
    assert.deepEqual(
        a.gargalo.causas.slice(0, 2).map((c) => c.id),
        ['equipa', 'exames'],
    );

    // Triados à espera de sala: o conselho não é reforçar a triagem
    a = analisarCom(`${base('triagem')} s.triados = 300; s.equipa = 48;`);
    assert.equal(a.gargalo.causas[0].id, 'salas');
    assert.ok(!a.gargalo.causas.some((c) => c.id === 'lugares'));

    // Sem indícios não se inventa uma causa
    a = analisarCom(`${base('verde')} state.turno.entradas.verde = 100;`);
    assert.equal(a.gargalo.id, 'verde');
    assert.deepEqual(a.gargalo.causas, []);
});

test('uma morte torna o turno difícil mesmo com o resto cumprido', () => {
    assert.equal(analisarCom('state.turno.criticosPerdidos = 1;').resultado, 'dificil');
});

test('só se compara com turnos da mesma hora e do mesmo cenário, e com amostra suficiente', () => {
    const j = carregarJogo();
    const reg = (hora, saldo, extra = '') =>
        `{ hora: ${hora}, saldo: ${saldo}, tempos: { laranja: 50 }, saidas: { laranja: 10 }, cenario: null ${extra} }`;
    j.correr(`state.historico = [${reg(8, 100)}, ${reg(20, 9999)}, ${reg(8, 1)}]`);
    assert.equal(j.correr('habitualDoTurno()'), null); // só um turno de dia anterior
    j.correr(`state.historico = [${reg(8, 100)}, ${reg(20, 9999)}, ${reg(8, 300)}, ${reg(8, 7777, ", cenario: 'gripe'")}, ${reg(8, 1)}]`);
    const h = limpo(j.correr('habitualDoTurno()'));
    assert.equal(h.turnos, 2);
    assert.equal(h.media.saldo, 200);
    assert.equal(h.tempos.laranja, 50);
    // Tempos com poucas saídas ou de jogos antigos (sem contagem) não entram
    j.correr('state.historico[0].saidas.laranja = 1; delete state.historico[2].saidas');
    assert.equal(j.correr('habitualDoTurno().tempos.laranja'), null);
});

test('as tendências precisam de duas janelas completas e respeitam a margem', () => {
    const j = carregarJogo();
    j.correr(`const reg = (saldo, fadiga) => ({ hora: 8, saldo, fadiga, erros: 1, criticosPerdidos: 0, gargalo: 'laranja' });
        state.historico = Array.from({ length: 11 }, () => reg(0, 20))`);
    assert.equal(j.correr('tendenciasIndicadores()'), null);
    j.correr('state.historico = Array.from({ length: 12 }, (_, i) => reg(i < 6 ? 0 : 5000, i < 6 ? 20 : 40))');
    const t = Object.fromEntries(limpo(j.correr('tendenciasIndicadores()')).map((x) => [x.id, x.sentido]));
    assert.deepEqual(t, { saldo: 'melhor', fadiga: 'pior', erros: 'estavel', criticosPerdidos: 'estavel' });
    assert.deepEqual(limpo(j.correr('gargalosRecorrentes()')), { turnos: 12, lista: [{ id: 'laranja', vezes: 12 }] });
});

test('um jogo antigo a meio do turno fecha o turno e avisa que as medições são parciais', () => {
    const j = carregarJogo();
    j.correr('prepararTurno(); for (let i = 0; i < 20; i++) passoSimulacao(); delete state.turno.medidas; aplicarCompatibilidade(state)');
    j.correr('while (state.shiftMinutes < state.shiftDuration) passoSimulacao()');
    const a = limpo(j.correr('fecharTurno().analise'));
    assert.equal(a.parcial, true);
    assert.equal(a.exames.concluidos, null);
});
