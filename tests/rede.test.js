// Testes da rede regional (js/rede.js, data/rede.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

function emTurno() {
    const j = carregarJogo();
    j.correr('prepararTurno(); state.shiftMinutes = 120');
    return j;
}

test('cada hospital tem três vizinhos diferentes, sempre os mesmos e nunca ele próprio', () => {
    const j = carregarJogo();
    const redes = j.correr('HOSPITAIS_SNS.map((h) => [h.id, h.regiao, criarRede(h.id).vizinhos.map((v) => v.id)])');
    for (const [id, regiao, vizinhos] of redes) {
        assert.equal(new Set(vizinhos).size, 3, id);
        assert.ok(!vizinhos.includes(id), id);
        if (regiao === 'Norte') assert.equal(j.correr(`hospitalPorId('${vizinhos[0]}').regiao`), 'Norte', id);
    }
    assert.equal(JSON.stringify(j.correr("criarRede('braga')")), JSON.stringify(j.correr("criarRede('braga')")));
});

test('os pedidos têm texto, efeitos conhecidos e memória', () => {
    const j = carregarJogo();
    const tipos = j.correr('Object.keys(NOME_MODIFICADOR)');
    for (const p of [...j.correr('PEDIDOS_REDE')]) {
        assert.ok(p.texto && p.rotulo && p.memoria.sim && p.memoria.nao, p.id);
        for (const m of p.aceitar.modificadores || []) assert.ok(tipos.includes(m.tipo), p.id);
    }
});

test('desviar ambulâncias baixa a afluência durante três horas, uma vez por turno, e gasta relação', () => {
    const j = emTurno();
    const v = j.state.rede.vizinhos[0];
    assert.equal(j.correr('fatorRede()'), 1);
    assert.equal(j.desviarAmbulancias(v.id).ok, true);
    assert.equal(v.relacao, 42);
    assert.equal(j.correr('fatorRede()'), 0.7);
    assert.equal(j.desviarAmbulancias(j.state.rede.vizinhos[1].id).motivo, 'em_curso');
    j.correr('state.shiftMinutes = 315');
    assert.equal(j.correr('fatorRede()'), 1);
    assert.equal(j.desviarAmbulancias(j.state.rede.vizinhos[1].id).motivo, 'limite');
});

test('transferir doentes sem cama liberta as macas, paga o transporte e respeita as vagas', () => {
    const j = emTurno();
    j.correr(
        'state.rooms.laranja.current = 5; state.rooms.amarelo.current = 8; state.internamento.aguardam = { laranja: 2, amarelo: 5, verde: 0 }',
    );
    const v = j.state.rede.vizinhos[0];
    const antes = j.state.budget;
    const r = j.transferirDoentes(v.id);
    assert.equal(r.n, 4);
    assert.equal(j.state.budget, antes - 1600);
    assert.equal(j.state.rooms.laranja.current, 3);
    assert.equal(j.state.rooms.amarelo.current, 6);
    assert.equal(j.correr('totalAguardamCama()'), 3);
    v.carga = 97;
    assert.equal(j.transferirDoentes(v.id).motivo, 'cheio');
});

test('com má relação recusam tudo; fora do turno não se pede', () => {
    const j = emTurno();
    j.correr('state.internamento.aguardam.amarelo = 3; state.rooms.amarelo.current = 5; state.rede.vizinhos[0].relacao = 10');
    const { id } = j.state.rede.vizinhos[0];
    assert.equal(j.desviarAmbulancias(id).motivo, 'relacao');
    assert.equal(j.transferirDoentes(id).motivo, 'relacao');
    const k = carregarJogo();
    assert.equal(k.desviarAmbulancias(k.state.rede.vizinhos[0].id).motivo, 'fora_do_turno');
});

test('responder a um pedido aplica os efeitos e fica na memória do vizinho', () => {
    const responder = (aceita) => {
        const j = carregarJogo();
        j.correr("state.rede.pedido = { id: 'camas', vizinho: state.rede.vizinhos[1].id }");
        assert.equal(j.responderPedidoRede(aceita), true);
        assert.equal(j.state.rede.pedido, null);
        return j;
    };
    const sim = responder(true);
    assert.equal(sim.state.rede.vizinhos[1].relacao, 62);
    assert.ok(sim.modificador('internamento') < 1);
    assert.equal(sim.correr('nomeOrigem(state.modificadores.at(-1).origem)'), sim.correr('nomeVizinho(state.rede.vizinhos[1].id)'));
    const nao = responder(false);
    assert.equal(nao.state.rede.vizinhos[1].relacao, 40);
    assert.equal(nao.state.rede.vizinhos[1].memoria[0].texto, 'Não lhes emprestaste camas');
});

test('os vizinhos fazem pedidos, a relação volta ao normal e nos cenários não pedem nada', () => {
    const contar = (antes) => {
        const j = carregarJogo({ semente: 4 });
        j.correr(antes);
        return j.correr(
            '(() => { let n = 0; for (let i = 0; i < 40; i++) { if (simularTurnoCompleto().rede.pedido) n++; state.rede.vizinhos.forEach((v) => { if (v.relacao < 0 || v.relacao > 100 || v.carga < 0 || v.carga > 100) throw new Error(v.id); }); } return n; })()',
        );
    };
    const n = contar('');
    assert.ok(n >= 4 && n <= 13, `${n} pedidos`);
    const c = carregarJogo();
    c.correr("iniciarCenario('gripe'); for (let i = 0; i < 12; i++) simularTurnoCompleto()");
    assert.equal(c.state.rede.pedido, null);
    const j = carregarJogo();
    j.correr('state.rede.vizinhos[0].relacao = 80; processarRede()');
    assert.equal(j.state.rede.vizinhos[0].relacao, 79);
});

test('jogos antigos recebem a rede do seu hospital e mudar de hospital muda os vizinhos', () => {
    const j = carregarJogo();
    const s = j.correr(
        "(() => { const s = JSON.parse(JSON.stringify(state)); delete s.rede; s.hospitalId = 'braga'; return aplicarCompatibilidade(s); })()",
    );
    assert.equal(JSON.stringify(s.rede), JSON.stringify(j.correr("criarRede('braga')")));
    j.correr("mudarDeHospital('sao-joao')");
    assert.equal(JSON.stringify(j.state.rede.vizinhos), JSON.stringify(j.correr("criarRede('sao-joao').vizinhos")));
});
