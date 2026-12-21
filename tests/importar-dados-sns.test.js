const test = require('node:test');
const assert = require('node:assert/strict');

const { DATASETS, extrairRegistos, validarDataset, pedirJson, importarDataset } = require('../tools/importar-dados-sns');

function registoManchester(alteracoes = {}) {
    return {
        tempo: '2026-09',
        instituicao: 'Hospital de Teste',
        no_de_atendimentos_em_urgencia_su_triagem_manchester_vermelha: 1,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_laranja: 2,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_amarela: 3,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_verde: 4,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_azul: 5,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_branca: 0,
        no_de_atendimentos_em_sem_triagem_manchester: 0,
        ...alteracoes,
    };
}

test('reconhece formatos de exportação JSON suportados', () => {
    const linha = registoManchester();
    assert.deepEqual(extrairRegistos([linha]), [linha]);
    assert.deepEqual(extrairRegistos({ records: [linha] }), [linha]);
    assert.deepEqual(extrairRegistos({ results: [linha] }), [linha]);
    assert.throws(() => extrairRegistos({ inesperado: [] }), /Formato JSON inesperado/);
});

test('valida campos obrigatórios e contagens Manchester', () => {
    const resultado = validarDataset('manchester', [registoManchester()]);
    assert.equal(resultado.valido, true);
    assert.equal(resultado.totalErros, 0);
});

test('não converte valores vazios em zero e assinala linhas sem contagens', () => {
    const linha = registoManchester({
        no_de_atendimentos_em_urgencia_su_triagem_manchester_vermelha: null,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_laranja: '',
        no_de_atendimentos_em_urgencia_su_triagem_manchester_amarela: null,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_verde: null,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_azul: null,
        no_de_atendimentos_em_urgencia_su_triagem_manchester_branca: null,
        no_de_atendimentos_em_sem_triagem_manchester: null,
    });
    const resultado = validarDataset('manchester', [linha]);
    assert.equal(resultado.valido, true);
    assert.equal(resultado.totalErros, 0);
    assert.ok(resultado.avisos.some((aviso) => aviso.motivo.includes('contagens estão vazias')));
    assert.equal(linha.no_de_atendimentos_em_urgencia_su_triagem_manchester_vermelha, null);
});

test('rejeita contagens negativas ou não inteiras', () => {
    const resultado = validarDataset('manchester', [
        registoManchester({
            no_de_atendimentos_em_urgencia_su_triagem_manchester_vermelha: -1,
        }),
    ]);
    assert.equal(resultado.valido, false);
    assert.ok(resultado.erros.some((erro) => erro.motivo === 'Contagem inválida.'));
});

test('sinaliza divergência entre componentes e total sem alterar os valores', () => {
    const resultado = validarDataset('tipos', [
        {
            tempo: '2026-09',
            instituicao: 'Hospital de Teste',
            urgencias_geral: 10,
            urgencias_pediatricas: 2,
            urgencia_obstetricia: 1,
            urgencia_psiquiatrica: 1,
            total_urgencias: 99,
        },
    ]);
    assert.equal(resultado.valido, true);
    assert.ok(resultado.avisos.some((aviso) => aviso.motivo.includes('difere do total')));
});

test('valida a presença de campos de valências sem assumir correspondência hospitalar', () => {
    const resultado = validarDataset('valencias', [
        {
            entidade_grupo_hospitalar: 'Entidade',
            unidade_hospitalar: 'Unidade',
            localizacao_geografica: null,
            endereco: null,
            codigo_postal: null,
            localidade: null,
            nome_do_servico_de_urgencia: 'Serviço',
            tipo_de_urgencia: 'SUB',
            nome_da_valencia: 'Valência',
        },
    ]);
    assert.equal(resultado.valido, true);
    assert.equal(DATASETS.valencias.id, 'caracterizacao-das-valencias-de-urgencia');
});

test('assinala possíveis duplicados sem eliminar registos', () => {
    const resultado = validarDataset('manchester', [registoManchester(), registoManchester()]);
    assert.equal(resultado.totalRegistos, 2);
    assert.ok(resultado.avisos.some((aviso) => aviso.motivo.includes('duplicado')));
});

test('repete pedidos em HTTP 429 e respeita Retry-After', async () => {
    let chamadas = 0;
    const esperas = [];
    const resposta = await pedirJson('https://exemplo.invalid/dados', {
        apiKey: 'chave-de-teste',
        maxTentativas: 2,
        esperar: async (ms) => esperas.push(ms),
        fetchImpl: async (url) => {
            chamadas++;
            assert.equal(new URL(url).searchParams.get('apikey'), 'chave-de-teste');
            if (chamadas === 1) {
                return { ok: false, status: 429, headers: { get: () => '2' } };
            }
            return { ok: true, json: async () => ({ ok: true }) };
        },
    });
    assert.deepEqual(resposta, { ok: true });
    assert.equal(chamadas, 2);
    assert.deepEqual(esperas, [2000]);
});

test('não repete erros HTTP permanentes e não expõe a chave na mensagem', async () => {
    await assert.rejects(
        pedirJson('https://exemplo.invalid/dados', {
            apiKey: 'segredo',
            maxTentativas: 3,
            esperar: async () => {},
            fetchImpl: async () => ({ ok: false, status: 401 }),
        }),
        (erro) => erro.message.includes('HTTP 401') && !erro.message.includes('segredo'),
    );
});

test('importa metadados e exportação usando um cliente HTTP injetado', async () => {
    const chamadas = [];
    const pedirJsonMock = async (url) => {
        chamadas.push(url);
        if (url.endsWith('/exports/json')) return [registoManchester()];
        return { dataset_id: DATASETS.manchester.id };
    };
    const resultado = await importarDataset('manchester', {
        apiBase: 'https://sns.invalid/api',
        pedirJson: pedirJsonMock,
    });
    assert.equal(resultado.validacao.valido, true);
    assert.equal(resultado.registos.length, 1);
    assert.equal(chamadas.length, 2);
    assert.ok(chamadas[0].endsWith('/catalog/datasets/atendimentos-em-urgencia-triagem-manchester'));
});
