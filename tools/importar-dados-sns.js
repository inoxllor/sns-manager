#!/usr/bin/env node
// Importa snapshots históricos agregados da API Transparência SNS.
// Requer Node.js 22+. Nunca é carregado pelo browser nem pelo motor do jogo.

const fs = require('node:fs/promises');
const path = require('node:path');

const API_BASE = (process.env.SNS_API_BASE || 'https://transparencia.sns.gov.pt/api/explore/v2.0').replace(/\/$/, '');
const DIRETORIO_RAIZ = path.join(__dirname, '..', 'data', 'sns', 'importacoes');
const TIMEOUT_MS = Number(process.env.SNS_TIMEOUT_MS || 30000);
const MAX_TENTATIVAS = Number(process.env.SNS_MAX_TENTATIVAS || 4);

const CAMPOS_CONTAGEM_MANCHESTER = [
    'no_de_atendimentos_em_urgencia_su_triagem_manchester_vermelha',
    'no_de_atendimentos_em_urgencia_su_triagem_manchester_laranja',
    'no_de_atendimentos_em_urgencia_su_triagem_manchester_amarela',
    'no_de_atendimentos_em_urgencia_su_triagem_manchester_verde',
    'no_de_atendimentos_em_urgencia_su_triagem_manchester_azul',
    'no_de_atendimentos_em_urgencia_su_triagem_manchester_branca',
    'no_de_atendimentos_em_sem_triagem_manchester',
];

const CAMPOS_CONTAGEM_TIPO = [
    'urgencias_geral',
    'urgencias_pediatricas',
    'urgencia_obstetricia',
    'urgencia_psiquiatrica',
    'total_urgencias',
];

const DATASETS = {
    manchester: {
        id: 'atendimentos-em-urgencia-triagem-manchester',
        camposObrigatorios: ['tempo', 'instituicao', ...CAMPOS_CONTAGEM_MANCHESTER],
        camposContagem: CAMPOS_CONTAGEM_MANCHESTER,
        chaveDuplicado: (r) => `${r.tempo}| ${r.instituicao}`,
    },
    tipos: {
        id: 'atendimentos-por-tipo-de-urgencia-hospitalar-link',
        camposObrigatorios: ['tempo', 'instituicao', ...CAMPOS_CONTAGEM_TIPO],
        camposContagem: CAMPOS_CONTAGEM_TIPO,
        chaveDuplicado: (r) => `${r.tempo}| ${r.instituicao}`,
    },
    valencias: {
        id: 'caracterizacao-das-valencias-de-urgencia',
        camposObrigatorios: [
            'entidade_grupo_hospitalar',
            'unidade_hospitalar',
            'localizacao_geografica',
            'endereco',
            'codigo_postal',
            'localidade',
            'nome_do_servico_de_urgencia',
            'tipo_de_urgencia',
            'nome_da_valencia',
        ],
        camposContagem: [],
        chaveDuplicado: (r) =>
            [
                r.entidade_grupo_hospitalar,
                r.unidade_hospitalar,
                r.nome_do_servico_de_urgencia,
                r.nome_da_valencia,
            ].join('|'),
    },
};

function extrairRegistos(dados) {
    if (Array.isArray(dados)) return dados;
    if (dados && Array.isArray(dados.records)) return dados.records;
    if (dados && Array.isArray(dados.results)) return dados.results;
    throw new Error('Formato JSON inesperado: não foi encontrada uma lista de registos.');
}

function camposDoRegisto(registo) {
    if (!registo || typeof registo !== 'object' || Array.isArray(registo)) return null;
    if (registo.fields && typeof registo.fields === 'object' && !Array.isArray(registo.fields)) {
        return registo.fields;
    }
    return registo;
}

function validarDataset(chave, registos) {
    const definicao = DATASETS[chave];
    if (!definicao) throw new Error(`Dataset desconhecido: ${chave}`);

    const erros = [];
    const avisos = [];
    const vistos = new Set();

    registos.forEach((registo, indice) => {
        const campos = camposDoRegisto(registo);
        if (!campos) {
            erros.push({ indice, motivo: 'Registo não é um objeto.' });
            return;
        }

        const emFalta = definicao.camposObrigatorios.filter((campo) => !(campo in campos));
        if (emFalta.length) {
            erros.push({ indice, motivo: 'Campos obrigatórios ausentes.', campos: emFalta });
        }

        for (const campo of definicao.camposContagem) {
            if (!(campo in campos) || campos[campo] === null || campos[campo] === '') continue;
            const valor = Number(campos[campo]);
            if (!Number.isInteger(valor) || valor < 0) {
                erros.push({ indice, motivo: 'Contagem inválida.', campo, valor: campos[campo] });
            }
        }

        if (chave !== 'valencias') {
            if (typeof campos.tempo === 'string' && !/^\d{4}-\d{2}$/.test(campos.tempo)) {
                avisos.push({ indice, motivo: 'Período fora do formato YYYY-MM.', valor: campos.tempo });
            }
            const valores = definicao.camposContagem.map((campo) => campos[campo]);
            if (valores.every((valor) => valor === null || valor === '')) {
                avisos.push({ indice, motivo: 'Todas as contagens estão vazias; não serão convertidas em zero.' });
            }
            if (chave === 'tipos') {
                const componentes = definicao.camposContagem.slice(0, 4);
                const numeros = componentes.map((campo) => campos[campo]);
                if (numeros.every((valor) => valor !== null && valor !== '' && Number.isFinite(Number(valor)))) {
                    const soma = numeros.reduce((total, valor) => total + Number(valor), 0);
                    if (campos.total_urgencias !== null && campos.total_urgencias !== '' && soma !== Number(campos.total_urgencias)) {
                        avisos.push({
                            indice,
                            motivo: 'A soma das tipologias difere do total publicado.',
                            somaComponentes: soma,
                            totalPublicado: campos.total_urgencias,
                        });
                    }
                }
            }
        }

        const chaveDuplicado = definicao.chaveDuplicado(campos);
        if (chaveDuplicado && vistos.has(chaveDuplicado)) {
            avisos.push({ indice, motivo: 'Chave de possível duplicado repetida.', chave: chaveDuplicado });
        }
        if (chaveDuplicado) vistos.add(chaveDuplicado);
    });

    return {
        dataset: definicao.id,
        totalRegistos: registos.length,
        registosComErro: new Set(erros.map((erro) => erro.indice)).size,
        totalErros: erros.length,
        totalAvisos: avisos.length,
        erros: erros.slice(0, 100),
        avisos: avisos.slice(0, 200),
        valido: registos.length > 0 && erros.length === 0,
    };
}

async function pedirJson(url, opcoes = {}) {
    const {
        apiKey = process.env.SNS_API_KEY,
        fetchImpl = globalThis.fetch,
        timeoutMs = TIMEOUT_MS,
        maxTentativas = MAX_TENTATIVAS,
        esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    } = opcoes;

    if (typeof fetchImpl !== 'function') throw new Error('Este Node.js não disponibiliza fetch().');
    if (!apiKey) throw new Error('Falta a variável de ambiente SNS_API_KEY. Não coloque a chave no código.');

    const destino = new URL(url);
    destino.searchParams.set('apikey', apiKey);

    for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
        let resposta;
        try {
            resposta = await fetchImpl(destino, {
                headers: { Accept: 'application/json' },
                signal: AbortSignal.timeout(timeoutMs),
            });
        } catch (erro) {
            if (tentativa === maxTentativas) {
                throw new Error(`Falha de rede após ${tentativa} tentativas: ${erro.message}`);
            }
            await esperar(Math.min(1000 * 2 ** (tentativa - 1), 10000));
            continue;
        }

        if (resposta.ok) {
            try {
                return await resposta.json();
            } catch {
                throw new Error('A API respondeu com conteúdo que não é JSON válido.');
            }
        }

        const repetivel = resposta.status === 429 || resposta.status >= 500;
        if (!repetivel || tentativa === maxTentativas) {
            throw new Error(`API Transparência SNS respondeu HTTP ${resposta.status}.`);
        }

        const retryAfter = Number(resposta.headers?.get?.('retry-after'));
        const espera = Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 30000)
            : Math.min(1000 * 2 ** (tentativa - 1), 10000);
        await esperar(espera);
    }

    throw new Error('Não foi possível obter resposta da API.');
}

async function importarDataset(chave, opcoes = {}) {
    const definicao = DATASETS[chave];
    if (!definicao) throw new Error(`Dataset desconhecido: ${chave}`);

    const base = (opcoes.apiBase || API_BASE).replace(/\/$/, '');
    const pedir = opcoes.pedirJson || pedirJson;
    const urlBase = `${base}/catalog/datasets/${definicao.id}`;
    const [metadados, exportacao] = await Promise.all([
        pedir(urlBase, opcoes),
        pedir(`${urlBase}/exports/json`, opcoes),
    ]);
    const registos = extrairRegistos(exportacao);
    const validacao = validarDataset(chave, registos);

    return { metadados, registos, validacao };
}

async function gravarImportacao(chave, resultado, diretorio) {
    const pasta = path.join(diretorio, DATASETS[chave].id);
    await fs.mkdir(pasta, { recursive: true });
    await Promise.all([
        fs.writeFile(path.join(pasta, 'metadados.json'), `${JSON.stringify(resultado.metadados, null, 2)}\n`),
        fs.writeFile(path.join(pasta, 'registos.json'), `${JSON.stringify(resultado.registos, null, 2)}\n`),
        fs.writeFile(path.join(pasta, 'validacao.json'), `${JSON.stringify(resultado.validacao, null, 2)}\n`),
    ]);
    return pasta;
}

function obterArgumentos(args) {
    const nomes = args.filter((arg) => !arg.startsWith('--'));
    const datasets = nomes.length ? nomes : Object.keys(DATASETS);
    const desconhecidos = datasets.filter((nome) => !DATASETS[nome]);
    if (desconhecidos.length) throw new Error(`Dataset(s) desconhecido(s): ${desconhecidos.join(', ')}`);
    return datasets;
}

async function main() {
    const datasets = obterArgumentos(process.argv.slice(2));
    const data = new Date().toISOString().replace(/[:.]/g, '-');
    const diretorio = path.join(DIRETORIO_RAIZ, data);
    let falhas = 0;

    for (const chave of datasets) {
        try {
            const resultado = await importarDataset(chave);
            const pasta = await gravarImportacao(chave, resultado, diretorio);
            console.log(`${chave}: ${resultado.validacao.totalRegistos} registos; ${resultado.validacao.totalErros} erros; ${resultado.validacao.totalAvisos} avisos.`);
            console.log(`  Snapshot: ${path.relative(process.cwd(), pasta)}`);
            if (!resultado.validacao.valido) falhas++;
        } catch (erro) {
            falhas++;
            console.error(`${chave}: ${erro.message}`);
        }
    }

    if (falhas) {
        console.error(`Importação concluída com ${falhas} dataset(s) inválido(s) ou não importado(s).`);
        process.exitCode = 1;
    } else {
        console.log('Importação concluída. Os snapshots ainda exigem revisão antes de serem usados na calibração.');
    }
}

if (require.main === module) {
    main().catch((erro) => {
        console.error(erro.message);
        process.exitCode = 1;
    });
}

module.exports = {
    DATASETS,
    extrairRegistos,
    validarDataset,
    pedirJson,
    importarDataset,
    gravarImportacao,
};
