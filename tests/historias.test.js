// Testes das histórias de doentes (js/historias.js, data/doentes.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const TIPOS_EFEITO = ['budget', 'reputation', 'farmacia', 'confianca', 'moral', 'modificadores'];

test('todas as histórias têm textos, opção por omissão e cenas que existem', () => {
    const j = carregarJogo();
    const sectores = j.correr('Object.keys(SECTORS)');
    const nomes = j.correr('Object.keys(NOME_MODIFICADOR)');
    const historias = j.correr('[...HISTORIAS_DOENTES, ...CRISES]');
    assert.equal(new Set(historias.map((x) => x.id)).size, historias.length);
    for (const h of historias) {
        assert.ok(h.nome && h.emoji && (sectores.includes(h.sector) || j.correr(`ehCrise('${h.id}')`)), h.id);
        assert.ok(h.cenas.inicio, `${h.id}: falta a cena inicial`);
        const alcancadas = new Set(['inicio']);
        for (const [nome, cena] of Object.entries(h.cenas)) {
            const onde = `${h.id}/${nome}`;
            assert.ok(cena.texto.length > 40, onde);
            assert.ok(cena.opcoes.length >= 2 && cena.opcoes.length <= 4, onde);
            assert.equal(cena.opcoes.filter((o) => o.omissao).length, 1, `${onde}: uma opção por omissão`);
            for (const o of cena.opcoes) {
                assert.ok(o.desfechos.length, `${onde}: ${o.rotulo}`);
                for (const ef of [o.efeitos, ...o.desfechos.map((d) => d.efeitos)].filter(Boolean)) {
                    for (const k of Object.keys(ef)) assert.ok(TIPOS_EFEITO.includes(k), `${onde}: efeito ${k}`);
                    for (const m of ef.modificadores || []) {
                        assert.ok(nomes.includes(m.tipo) && m.turnos >= 1 && m.valor > 0.5 && m.valor < 1.5, `${onde}: ${m.tipo}`);
                    }
                }
                for (const d of o.desfechos.filter((x) => x.segue)) {
                    assert.ok(h.cenas[d.segue.cena], `${onde}: segue para ${d.segue.cena}, que não existe`);
                    alcancadas.add(d.segue.cena);
                }
            }
        }
        assert.equal(alcancadas.size, Object.keys(h.cenas).length, `${h.id}: há cenas a que não se chega`);
    }
});

// Põe uma cena à espera de decisão a meio de um turno
function comCena(id, cena = 'inicio', opcoes = {}) {
    const j = carregarJogo(opcoes);
    j.correr('state.turnCount = 6; prepararTurno(); state.historias.marcada = null');
    j.correr(`state.historias.ativa = { id: '${id}', cena: '${cena}' }`);
    return j;
}

test('decidir aplica os efeitos, guarda no diário e marca a continuação', () => {
    const j = comCena('dona-amelia');
    const antes = j.state.budget;
    const e = j.correr('decidirHistoria(0)');
    assert.equal(j.state.budget, antes - 600);
    assert.equal(e.continua, true);
    assert.equal(j.state.historias.ativa, null);
    assert.equal(j.state.historias.diario[0].opcao, 'Chamar a assistente social');
    assert.equal(JSON.stringify(j.state.historias.agenda), JSON.stringify([{ id: 'dona-amelia', cena: 'bolo', turno: 11 }]));
    assert.equal(j.correr('decidirHistoria(0)'), null, 'a mesma cena não se decide duas vezes');
});

test('a continuação aparece no turno marcado, durante o turno', () => {
    const j = carregarJogo();
    j.correr("state.turnCount = 11; state.historias.agenda = [{ id: 'dona-amelia', cena: 'bolo', turno: 11 }]; prepararTurno()");
    assert.equal(j.state.historias.marcada.cena, 'bolo');
    assert.equal(j.state.historias.agenda.length, 0);
    j.correr('while (state.shiftMinutes < 480) passoSimulacao()');
    assert.equal(j.state.historias.ativa.cena, 'bolo');
});

test('sem decisão até ao fim do turno aplica-se a opção por omissão e entra no relatório', () => {
    const j = comCena('casal-ingles');
    const r = j.correr('fecharTurno()');
    assert.equal(r.historias.length, 1);
    assert.equal(r.historias[0].automatico, true);
    assert.equal(r.historias[0].opcao, 'Esperar pela TAC antes de decidir');
    assert.equal(j.state.historias.ativa, null);
});

test('moral e confiança da tutela mudam com os efeitos e ficam entre 0 e 100', () => {
    const j = carregarJogo();
    j.correr('state.tutela.confianca = 99; aplicarEfeitos({ moral: 4, confianca: 5 })');
    assert.equal(j.state.tutela.confianca, 100);
    assert.ok(j.state.staff.every((p) => p.moral === 74));
    assert.match(j.correr('descreverEfeitos({ moral: 4, confianca: -5 })'), /confiança da tutela −5 · moral da equipa \+4/);
});

test('as histórias não gastam aleatorio(): a sequência da simulação fica igual', () => {
    const seguintes = [1, 999].map((semente) => {
        const j = carregarJogo({ semente: 5 });
        j.correr(`state.turnCount = 6; state.historias.semente = ${semente}`);
        j.correr('marcarHistoriaDoTurno(); state.shiftMinutes = 480; processarHistorias(); fecharHistoriasDoTurno()');
        return j.correr('aleatorio()');
    });
    assert.equal(seguintes[0], seguintes[1]);
});

test('o primeiro turno e os cenários não têm histórias; em 30 turnos aparecem várias, sem repetir o início', () => {
    const j = carregarJogo({ semente: 3 });
    j.correr('prepararTurno()');
    assert.equal(j.state.historias.marcada, null);
    const c = carregarJogo({ semente: 3 });
    c.correr("iniciarCenario('gripe'); for (let i = 0; i < 6; i++) simularTurnoCompleto()");
    assert.equal(c.state.historias.diario.length, 0);

    const k = carregarJogo({ semente: 3 });
    k.correr('for (let i = 0; i < 30; i++) simularTurnoCompleto()');
    const diario = k.state.historias.diario;
    assert.ok(diario.length >= 7 && diario.length <= 25, `${diario.length} decisões`);
    assert.ok(new Set(diario.map((e) => e.turno)).size === diario.length, 'no máximo uma por turno');
});

test('gravar a meio de uma cena e carregar mantém-na; jogos antigos recebem o estado por omissão', () => {
    const j = comCena('dona-amelia');
    const s = j.correr('aplicarCompatibilidade(JSON.parse(JSON.stringify(state)))');
    assert.equal(s.historias.ativa.id, 'dona-amelia');
    const antigo = j.correr(
        '(() => { const s = JSON.parse(JSON.stringify(state)); delete s.historias; return aplicarCompatibilidade(s); })()',
    );
    assert.equal(antigo.historias.ativa, null);
    assert.equal(antigo.historias.diario.length, 0);
});

test('mudar de hospital guarda as histórias já conhecidas e larga as continuações', () => {
    const j = carregarJogo();
    j.correr(
        "state.turnCount = 56; state.historias.vistas = { 'dona-amelia': 50 }; state.historias.agenda = [{ id: 'dona-amelia', cena: 'bolo', turno: 60 }]",
    );
    j.correr("mudarDeHospital('sao-joao')");
    assert.equal(j.state.historias.vistas['dona-amelia'], -6);
    assert.equal(j.state.historias.agenda.length, 0);
    assert.equal(j.correr("historiaNovaPossivel(definicaoHistoria('dona-amelia'))"), false);
});
