// Testes das crises em cadeia (js/historias.js, data/crises.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

function comCrise(id, cena = 'inicio', turno = 10) {
    const j = carregarJogo();
    j.correr(`state.turnCount = ${turno}; prepararTurno(); state.historias.marcada = null; state.shiftMinutes = 120`);
    j.correr(`state.historias.vistas['${id}'] = ${turno}; state.historias.ativa = { id: '${id}', cena: '${cena}' }`);
    return j;
}

test('uma escolha abre a seguinte no mesmo turno e fica no caminho da crise', () => {
    const j = comCrise('ataque-informatico');
    j.correr('decidirHistoria(2)');
    assert.equal(j.state.historias.marcada.cena, 'alastrou');
    assert.equal(j.state.historias.marcada.minuto, 180);
    j.correr('while (state.shiftMinutes < 180) passoSimulacao(); processarHistorias()');
    assert.equal(j.state.historias.ativa.cena, 'alastrou');
    j.correr('decidirHistoria(1)');
    const passos = j.correr("passosDaCrise('ataque-informatico').map((e) => e.opcao).join(' | ')");
    assert.equal(passos, 'Reiniciar e ver se passa | Não pagar e desligar tudo agora');
});

test('perto do fim do turno, ou sem decisão, a crise continua logo no turno seguinte', () => {
    const j = comCrise('ataque-informatico');
    j.correr('state.shiftMinutes = 700; decidirHistoria(0)');
    assert.equal(j.state.historias.agenda[0].turno, 11);
    const k = comCrise('ataque-informatico');
    k.correr('fecharTurno()');
    assert.equal(k.state.turnCount, 11);
    assert.equal(k.state.historias.agenda[0].turno, 11);
    k.correr('prepararTurno()');
    assert.equal(k.state.historias.marcada.cena, 'alastrou');
});

test('o gerador que ficou por reparar no Gabinete falha sempre', () => {
    const cenas = (adiado) => {
        const r = [];
        for (let s = 1; s <= 20; s++) {
            const j = comCrise('falha-energia');
            j.correr(`state.historias.semente = ${s * 977}`);
            if (adiado) j.correr("state.gabinete.historico = [{ id: 'gerador-avariado', turno: 4, opcao: 'Adiar a reparação' }]");
            j.correr('decidirHistoria(0)');
            r.push(j.state.historias.marcada.cena);
        }
        return r;
    };
    assert.ok(cenas(true).every((c) => c === 'escuras'));
    assert.ok(cenas(false).filter((c) => c === 'gasoleo').length >= 10);
    assert.ok(carregarJogo().correr("definicaoAssunto('gerador-avariado').opcoes.some((o) => o.rotulo === 'Adiar a reparação')"));
});

test('as crises são raras, começam depois da primeira semana e acabam sempre', () => {
    let total = 0;
    for (let s = 1; s <= 6; s++) {
        const j = carregarJogo({ semente: s });
        const inicios = j.correr(`(() => {
            const r = [];
            for (let i = 0; i < 56; i++) {
                simularTurnoCompleto();
                if (state.historias.ultimaCrise >= 0 && r.at(-1) !== state.historias.ultimaCrise) r.push(state.historias.ultimaCrise);
            }
            return r;
        })()`);
        assert.ok(
            inicios.every((t, i) => t >= 8 && (i === 0 || t - inicios[i - 1] >= 12)),
            inicios.join(),
        );
        total += inicios.length;
        const porCrise = {};
        for (const e of j.state.historias.diario) porCrise[e.id] = (porCrise[e.id] || 0) + 1;
        for (const [id, n] of Object.entries(porCrise)) assert.ok(n <= 6, `${id}: ${n} cenas`);
    }
    assert.ok(total >= 6 && total <= 24, `${total} crises em 6 épocas`);
});

test('a continuação de uma crise passa à frente da de um doente', () => {
    const j = carregarJogo();
    j.correr(`state.turnCount = 12;
        state.historias.agenda = [{ id: 'dona-amelia', cena: 'bolo', turno: 12 }, { id: 'rotura-de-agua', cena: 'orcamento', turno: 12 }];
        prepararTurno()`);
    assert.equal(j.state.historias.marcada.id, 'rotura-de-agua');
    assert.equal(j.state.historias.agenda.length, 1);
});
