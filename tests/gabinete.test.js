// Testes do gabinete do diretor (js/gabinete.js, data/assuntos.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

// Põe um assunto na caixa de entrada, como se tivesse chegado no fecho do turno atual
function receber(j, id) {
    j.correr(
        `state.gabinete.caixa.push({ uid: state.gabinete.seq++, id: '${id}', chegada: state.turnCount, prazo: state.turnCount + definicaoAssunto('${id}').prazo })`,
    );
    return j.state.gabinete.caixa.at(-1).uid;
}

test('todos os assuntos têm opções válidas e uma opção por omissão', () => {
    const j = carregarJogo();
    const tipos = new Set(['afluencia', 'ritmo', 'fadiga', 'salarios', 'receita']);
    const sectores = j.correr('Object.keys(SECTORS)');
    const ids = new Set();
    for (const a of j.correr('ASSUNTOS')) {
        assert.ok(!ids.has(a.id), `id repetido: ${a.id}`);
        ids.add(a.id);
        assert.ok(a.opcoes.length >= 2, `${a.id}: precisa de pelo menos 2 opções`);
        assert.equal(a.opcoes.filter((o) => o.omissao).length, 1, `${a.id}: uma opção por omissão`);
        assert.ok(a.prazo >= 1 && a.probabilidade > 0 && a.probabilidade <= 1, a.id);
        const efeitos = [a.aoChegar, ...a.opcoes.map((o) => o.efeitos)].filter(Boolean);
        for (const e of efeitos) {
            for (const m of e.modificadores || []) {
                assert.ok(tipos.has(m.tipo), `${a.id}: tipo ${m.tipo}`);
                assert.ok(m.turnos >= 1 && m.valor > 0, `${a.id}: modificador`);
                if (m.sector) assert.ok(sectores.includes(m.sector), `${a.id}: sector ${m.sector}`);
            }
        }
    }
});

test('decidir aplica custo, reputação e modificadores, e regista no histórico', () => {
    const j = carregarJogo();
    const uid = receber(j, 'reclamacao-ers');
    j.correr('state.reputation = 80');
    const antes = j.state.budget;
    assert.equal(j.correr(`decidirAssunto(${uid}, 0)`), true);
    assert.equal(j.state.budget, antes - 5000);
    assert.equal(j.state.reputation, 82);
    assert.equal(j.state.gabinete.caixa.length, 0);
    assert.equal(j.state.gabinete.historico[0].automatico, false);
    assert.ok(Math.abs(j.correr("modificador('ritmo', 'verde')") - 1.1) < 1e-9);
    assert.equal(j.correr("modificador('ritmo', 'amarelo')"), 1);
    assert.equal(j.correr(`decidirAssunto(${uid}, 0)`), false); // já decidido
});

test('o modificador de ritmo muda o ritmo de atendimento do sector', () => {
    const j = carregarJogo();
    const base = j.ritmoAtendimento('verde');
    j.correr("state.modificadores.push({ tipo: 'ritmo', valor: 1.3, sector: 'verde', turnos: 2 })");
    assert.ok(Math.abs(j.ritmoAtendimento('verde') - base * 1.3) < 1e-9);
    j.correr("state.modificadores.push({ tipo: 'ritmo', valor: 0.8, turnos: 1 })"); // global: todos os sectores
    assert.ok(Math.abs(j.ritmoAtendimento('verde') - base * 1.3 * 0.8) < 1e-9);
});

test('modificadores de afluência, fadiga, salários e receita chegam ao motor', () => {
    // Afluência: mesma semente, mais doentes com o modificador
    const contar = (mod) => {
        const j = carregarJogo({ semente: 3 });
        if (mod) j.correr(`state.modificadores.push(${mod})`);
        j.correr('state.shiftMinutes = 600; for (let i = 0; i < 20; i++) processarEntradaDoentes()');
        return j.state.flow.admissao + j.state.flow.triagem + j.correr('Object.values(state.rooms).reduce((t, r) => t + r.current, 0)');
    };
    assert.ok(contar("{ tipo: 'afluencia', valor: 1.5, turnos: 1 }") > contar(null));

    const j = carregarJogo();
    j.correr(
        "state.staff.forEach((s) => { s.perks = []; }); state.modificadores.push({ tipo: 'fadiga', valor: 0.5, turnos: 1 }); processarFadiga()",
    );
    const m = j.state.staff.find((s) => s.role === 'auxiliar' && s.assignedSector);
    assert.equal(m.fatigue, 0.5);

    const semMod = carregarJogo().correr('prepararTurno(); fecharTurno()');
    const comMod = carregarJogo().correr(
        "state.modificadores.push({ tipo: 'salarios', valor: 1.1, turnos: 1 }, { tipo: 'receita', valor: 2, turnos: 1 }); prepararTurno(); fecharTurno()",
    );
    assert.equal(comMod.totalSalarios, Math.round(semMod.totalSalarios * 1.1));
    assert.equal(comMod.receitaBase, semMod.receitaBase * 2);
});

test('modificadores acabam ao fim dos turnos indicados', () => {
    const j = carregarJogo();
    j.correr("state.modificadores.push({ tipo: 'afluencia', valor: 1.2, turnos: 2 })");
    j.correr('avancarModificadores()');
    assert.ok(Math.abs(j.correr("modificador('afluencia')") - 1.2) < 1e-9);
    j.correr('avancarModificadores()');
    assert.equal(j.correr("modificador('afluencia')"), 1);
    assert.equal(j.state.modificadores.length, 0);
});

test('sem decisão até ao prazo aplica-se a opção por omissão', () => {
    const j = carregarJogo();
    j.correr('state.reputation = 80');
    receber(j, 'reclamacao-ers'); // prazo 2 turnos
    j.correr('state.turnCount += 1');
    assert.equal(j.correr('expirarAssuntos()'), 0);
    j.correr('state.turnCount += 1');
    assert.equal(j.correr('expirarAssuntos()'), 1);
    assert.equal(j.state.reputation, 75);
    assert.equal(j.state.gabinete.historico[0].automatico, true);
    assert.ok(j.logs.some((l) => l.msg.includes('sem decisão')));
});

test('assuntos chegam conforme a condição, sem repetir e com limite por turno', () => {
    const j = carregarJogo();
    // Farmácia quase vazia e espera longa no Verde: condições verdadeiras
    j.correr('state.upgrades.pharmaStock = 5; state.reputation = 95');
    j.correr('ASSUNTOS.forEach((a) => { a.probabilidade = 1; })');
    const n = j.correr('gerarAssuntos({ fadigaMedia: 80, tempos: { verde: 999 } })');
    assert.equal(n, 2); // GABINETE.maxNovosPorTurno
    j.correr('gerarAssuntos({ fadigaMedia: 80, tempos: { verde: 999 } })');
    const ids = j.state.gabinete.caixa.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length);

    const k = carregarJogo();
    k.correr('ASSUNTOS.forEach((a) => { a.probabilidade = 1; })');
    k.correr('gerarAssuntos({ fadigaMedia: 10, tempos: { verde: 10 } })');
    k.correr('gerarAssuntos({ fadigaMedia: 10, tempos: { verde: 10 } })');
    k.correr('gerarAssuntos({ fadigaMedia: 10, tempos: { verde: 10 } })');
    const recebidos = k.state.gabinete.caixa.map((a) => a.id);
    assert.ok(!recebidos.includes('carta-exaustao'), 'fadiga baixa: sem carta');
    assert.ok(!recebidos.includes('reclamacao-ers'), 'espera curta: sem reclamação');
    assert.ok(!recebidos.includes('rutura-farmacia'), 'farmácia cheia: sem rutura');
});

test('um assunto decidido não volta antes do intervalo de repetição', () => {
    const j = carregarJogo();
    j.correr("ASSUNTOS.forEach((a) => { a.probabilidade = a.id === 'mecenato' ? 1 : 0; })");
    j.correr('gerarAssuntos({})');
    j.correr(`decidirAssunto(${j.state.gabinete.caixa[0].uid}, 1)`);
    j.correr('state.turnCount += 3; gerarAssuntos({})');
    assert.equal(j.state.gabinete.caixa.length, 0);
    j.correr('state.turnCount += 1; gerarAssuntos({})');
    assert.equal(j.state.gabinete.caixa.length, 1);
});

test('o surto aumenta a afluência logo que chega', () => {
    const j = carregarJogo();
    j.correr("ASSUNTOS.forEach((a) => { a.probabilidade = a.id === 'surto-gripe' ? 1 : 0; })");
    j.correr('gerarAssuntos({})');
    assert.ok(Math.abs(j.correr("modificador('afluencia')") - 1.25) < 1e-9);
});

test('descreverEfeitos resume custos e modificadores', () => {
    const j = carregarJogo();
    const txt = j.correr(
        "descreverEfeitos({ budget: -25000, reputation: 2, modificadores: [{ tipo: 'ritmo', valor: 1.3, sector: 'verde', turnos: 3 }] })",
    );
    assert.match(txt, /−€25.000/);
    assert.match(txt, /reputação \+2/);
    assert.match(txt, /ritmo Verdes \+30% \(3 turnos\)/);
});

test('jogos gravados antigos recebem gabinete vazio', () => {
    const j = carregarJogo();
    const s = j.correr('aplicarCompatibilidade({})');
    assert.deepEqual(JSON.parse(JSON.stringify(s.gabinete)), { caixa: [], historico: [], seq: 1 });
    assert.deepEqual(JSON.parse(JSON.stringify(s.modificadores)), []);
});
