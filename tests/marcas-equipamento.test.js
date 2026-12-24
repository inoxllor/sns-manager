const test = require('node:test');
const assert = require('node:assert/strict');
const { carregarJogo } = require('../tools/carregar-jogo.js');

const quase = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const por = (j, tipo, marca, sector) =>
    j.correr(
        `state.equipment = [{ id: 1, tipo: '${tipo}', marca: '${marca}', sector: '${sector}', avariado: false }]; recalcularCapacidades()`,
    );

test('cada tipo tem a marca de referência e todas as marcas têm vantagens e desvantagens', () => {
    const j = carregarJogo();
    const marcas = j.correr('MARCAS_EQUIP');
    for (const [tipo, eq] of Object.entries(j.correr('EQUIP_CATALOG'))) {
        assert.ok(eq.marcas.includes('padrao'), tipo);
        assert.equal(j.precoEquipamento(tipo, 'padrao'), eq.custo);
        for (const id of eq.marcas) {
            assert.ok(marcas[id], `${tipo}: marca ${id}`);
            const p = j.perfilMarca(tipo, id);
            assert.ok(p.efeitos.length && p.vantagens.length, `${tipo} ${id}`);
            if (id !== 'padrao') assert.ok(p.desvantagens.length, `${tipo} ${id}`);
        }
    }
});

test('a marca muda o preço, o ritmo, os lugares e o diagnóstico', () => {
    const j = carregarJogo();
    assert.equal(j.precoEquipamento('monitor', 'economica'), 3600);
    assert.equal(j.precoEquipamento('imagiologia', 'desempenho'), 64000);
    const base = j.ritmoAtendimento('reanima');
    por(j, 'ecg', 'economica', 'reanima');
    quase(j.ritmoAtendimento('reanima') - base, 0.42);
    por(j, 'ecg', 'desempenho', 'reanima');
    quase(j.ritmoAtendimento('reanima') - base, 1.08);
    const lugares = j.correr('ROOM_BASE.verde');
    por(j, 'cama', 'economica', 'verde');
    assert.equal(j.state.rooms.verde.max, lugares + 1);
    j.correr('state.equipment = []');
    const mcdt = j.fatorMCDT();
    por(j, 'imagiologia', 'desempenho', 'mcdt');
    quase(j.fatorMCDT() - mcdt, 0.72);
});

test('a redução de erros vale no sector e não acumula', () => {
    const j = carregarJogo();
    const antes = j.probabilidadeErro('laranja');
    por(j, 'monitor', 'seguranca', 'laranja');
    quase(j.probabilidadeErro('laranja'), antes * 0.85);
    j.correr("state.equipment.push({ id: 2, tipo: 'ecg', marca: 'seguranca', sector: 'laranja', avariado: false })");
    quase(j.probabilidadeErro('laranja'), antes * 0.85);
});

test('a marca de conforto reduz a fadiga ganha no sector', () => {
    const fadiga = (marca) => {
        const j = carregarJogo();
        por(j, 'monitor', marca, 'amarelo');
        j.correr('state.staff.forEach((s) => { s.fatigue = 20; })');
        for (let i = 0; i < 20; i++) j.processarFadiga(false);
        return j.correr("state.staff.filter((s) => s.assignedSector === 'amarelo' && deServico(s)).reduce((t, s) => t + s.fatigue, 0)");
    };
    assert.ok(fadiga('conforto') < fadiga('padrao'));
});

test('avaria: para um turno, custa a reparação e volta a funcionar', () => {
    const j = carregarJogo();
    const base = j.ritmoAtendimento('reanima');
    por(j, 'monitor', 'economica', 'reanima');
    j.correr('MARCAS_EQUIP.economica.avaria = 1');
    const r = j.processarEquipamento();
    assert.equal(r.avarias.length, 1);
    assert.equal(r.custo, 300);
    quase(j.ritmoAtendimento('reanima'), base);
    const seguinte = j.processarEquipamento();
    assert.equal(seguinte.custo, 0);
    quase(j.ritmoAtendimento('reanima') - base, 0.35);
});

test('uma cama ocupada não avaria', () => {
    const j = carregarJogo();
    por(j, 'cama', 'economica', 'verde');
    j.correr('MARCAS_EQUIP.economica.avaria = 1; state.rooms.verde.current = state.rooms.verde.max');
    const doentes = j.state.rooms.verde.current;
    assert.equal(j.processarEquipamento().avarias.length, 0);
    assert.equal(j.state.rooms.verde.current, doentes);
});

test('a manutenção entra nos custos do turno', () => {
    const j = carregarJogo();
    por(j, 'imagiologia', 'desempenho', 'mcdt');
    const r = j.simularTurnoCompleto();
    assert.equal(r.equipamento.manutencao, 400);
    assert.equal(
        r.custosTotal,
        r.totalSalarios + r.custoFuncionamento + r.penalRep + r.multas + r.custoEventos + r.custoEsperaCama + r.equipamento.custo,
    );
});

test('equipamento de jogos antigos fica com a marca de referência e o mesmo efeito', () => {
    const j = carregarJogo();
    const s = j.aplicarCompatibilidade({ ...j.state, equipment: [{ id: 1, tipo: 'monitor', sector: 'amarelo' }] });
    assert.equal(s.equipment[0].marca, 'padrao');
    assert.equal(s.equipment[0].avariado, false);
});
