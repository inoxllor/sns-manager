// Dados: hospitais do SNS que se podem escolher e que formam a Liga SNS.
// Fonte: lista de entidades do SNS (https://www.sns.gov.pt/institucional/entidades-de-saude/):
// as 39 Unidades Locais de Saúde (ULS, setor público empresarial) e os hospitais em
// parceria público-privada (PPP) em funcionamento. De cada ULS entra o hospital com a
// urgência principal. Os cinco hospitais que o Governo decidiu passar a PPP em 2025
// (Braga, Loures, Amadora-Sintra, Vila Franca de Xira e Almada) continuam como ULS até
// a parceria começar.
// dimensao: central (hospital central/universitário), grande ou medio. Serve para escolher
// rivais parecidos e ordená-los na liga (js/liga.js); não é uma avaliação da qualidade real.

const HOSPITAIS_SNS = [
    // Norte
    {
        id: 'alto-minho',
        nome: 'Hospital de Santa Luzia (Viana do Castelo)',
        entidade: 'ULS Alto Minho',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'medio',
    },
    {
        id: 'barcelos-esposende',
        nome: 'Hospital Santa Maria Maior (Barcelos)',
        entidade: 'ULS Barcelos/Esposende',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'medio',
    },
    { id: 'braga', nome: 'Hospital de Braga', entidade: 'ULS Braga', tipo: 'ULS', regiao: 'Norte', dimensao: 'grande' },
    {
        id: 'alto-ave',
        nome: 'Hospital da Senhora da Oliveira (Guimarães)',
        entidade: 'ULS Alto Ave',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'grande',
    },
    {
        id: 'medio-ave',
        nome: 'Hospital de Vila Nova de Famalicão',
        entidade: 'ULS Médio Ave',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'medio',
    },
    {
        id: 'povoa-vila-conde',
        nome: 'Hospital da Póvoa de Varzim',
        entidade: 'ULS Póvoa de Varzim/Vila do Conde',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'medio',
    },
    {
        id: 'matosinhos',
        nome: 'Hospital Pedro Hispano (Matosinhos)',
        entidade: 'ULS Matosinhos',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'grande',
    },
    { id: 'sao-joao', nome: 'Hospital de São João (Porto)', entidade: 'ULS São João', tipo: 'ULS', regiao: 'Norte', dimensao: 'central' },
    {
        id: 'santo-antonio',
        nome: 'Hospital de Santo António (Porto)',
        entidade: 'ULS Santo António',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'central',
    },
    {
        id: 'gaia-espinho',
        nome: 'Hospital de Vila Nova de Gaia',
        entidade: 'ULS Gaia/Espinho',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'grande',
    },
    {
        id: 'tamega-sousa',
        nome: 'Hospital Padre Américo (Penafiel)',
        entidade: 'ULS Tâmega e Sousa',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'grande',
    },
    {
        id: 'entre-douro-vouga',
        nome: 'Hospital de São Sebastião (Santa Maria da Feira)',
        entidade: 'ULS Entre Douro e Vouga',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'grande',
    },
    {
        id: 'tras-os-montes',
        nome: 'Hospital de Vila Real',
        entidade: 'ULS Trás-os-Montes e Alto Douro',
        tipo: 'ULS',
        regiao: 'Norte',
        dimensao: 'grande',
    },
    { id: 'nordeste', nome: 'Hospital de Bragança', entidade: 'ULS Nordeste', tipo: 'ULS', regiao: 'Norte', dimensao: 'medio' },
    // Centro
    {
        id: 'aveiro',
        nome: 'Hospital Infante D. Pedro (Aveiro)',
        entidade: 'ULS Região de Aveiro',
        tipo: 'ULS',
        regiao: 'Centro',
        dimensao: 'grande',
    },
    {
        id: 'viseu',
        nome: 'Hospital de São Teotónio (Viseu)',
        entidade: 'ULS Viseu Dão-Lafões',
        tipo: 'ULS',
        regiao: 'Centro',
        dimensao: 'grande',
    },
    { id: 'guarda', nome: 'Hospital Sousa Martins (Guarda)', entidade: 'ULS Guarda', tipo: 'ULS', regiao: 'Centro', dimensao: 'medio' },
    { id: 'cova-beira', nome: 'Hospital Pêro da Covilhã', entidade: 'ULS Cova da Beira', tipo: 'ULS', regiao: 'Centro', dimensao: 'medio' },
    {
        id: 'castelo-branco',
        nome: 'Hospital Amato Lusitano (Castelo Branco)',
        entidade: 'ULS Castelo Branco',
        tipo: 'ULS',
        regiao: 'Centro',
        dimensao: 'medio',
    },
    {
        id: 'coimbra',
        nome: 'Hospitais da Universidade de Coimbra',
        entidade: 'ULS Coimbra',
        tipo: 'ULS',
        regiao: 'Centro',
        dimensao: 'central',
    },
    {
        id: 'baixo-mondego',
        nome: 'Hospital Distrital da Figueira da Foz',
        entidade: 'ULS Baixo Mondego',
        tipo: 'ULS',
        regiao: 'Centro',
        dimensao: 'medio',
    },
    {
        id: 'leiria',
        nome: 'Hospital de Santo André (Leiria)',
        entidade: 'ULS Região de Leiria',
        tipo: 'ULS',
        regiao: 'Centro',
        dimensao: 'grande',
    },
    { id: 'oeste', nome: 'Hospital de Caldas da Rainha', entidade: 'ULS Oeste', tipo: 'ULS', regiao: 'Centro', dimensao: 'medio' },
    { id: 'medio-tejo', nome: 'Hospital de Abrantes', entidade: 'ULS Médio Tejo', tipo: 'ULS', regiao: 'Centro', dimensao: 'medio' },
    // Lisboa e Vale do Tejo
    {
        id: 'leziria',
        nome: 'Hospital Distrital de Santarém',
        entidade: 'ULS Lezíria',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'medio',
    },
    {
        id: 'estuario-tejo',
        nome: 'Hospital de Vila Franca de Xira',
        entidade: 'ULS Estuário do Tejo',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'medio',
    },
    {
        id: 'loures-odivelas',
        nome: 'Hospital Beatriz Ângelo (Loures)',
        entidade: 'ULS Loures-Odivelas',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'grande',
    },
    {
        id: 'amadora-sintra',
        nome: 'Hospital Fernando Fonseca (Amadora)',
        entidade: 'ULS Amadora/Sintra',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'grande',
    },
    {
        id: 'santa-maria',
        nome: 'Hospital de Santa Maria (Lisboa)',
        entidade: 'ULS Santa Maria',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'central',
    },
    {
        id: 'sao-jose',
        nome: 'Hospital de São José (Lisboa)',
        entidade: 'ULS São José',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'central',
    },
    {
        id: 'lisboa-ocidental',
        nome: 'Hospital de São Francisco Xavier (Lisboa)',
        entidade: 'ULS Lisboa Ocidental',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'central',
    },
    {
        id: 'cascais',
        nome: 'Hospital de Cascais Dr. José de Almeida',
        entidade: 'PPP Lusíadas Saúde',
        tipo: 'PPP',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'grande',
    },
    {
        id: 'almada-seixal',
        nome: 'Hospital Garcia de Orta (Almada)',
        entidade: 'ULS Almada-Seixal',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'grande',
    },
    {
        id: 'arco-ribeirinho',
        nome: 'Hospital Nossa Senhora do Rosário (Barreiro)',
        entidade: 'ULS Arco Ribeirinho',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'medio',
    },
    {
        id: 'arrabida',
        nome: 'Hospital de São Bernardo (Setúbal)',
        entidade: 'ULS Arrábida',
        tipo: 'ULS',
        regiao: 'Lisboa e Vale do Tejo',
        dimensao: 'grande',
    },
    // Alentejo
    {
        id: 'alto-alentejo',
        nome: 'Hospital Dr. José Maria Grande (Portalegre)',
        entidade: 'ULS Alto Alentejo',
        tipo: 'ULS',
        regiao: 'Alentejo',
        dimensao: 'medio',
    },
    {
        id: 'alentejo-central',
        nome: 'Hospital do Espírito Santo (Évora)',
        entidade: 'ULS Alentejo Central',
        tipo: 'ULS',
        regiao: 'Alentejo',
        dimensao: 'grande',
    },
    {
        id: 'baixo-alentejo',
        nome: 'Hospital José Joaquim Fernandes (Beja)',
        entidade: 'ULS Baixo Alentejo',
        tipo: 'ULS',
        regiao: 'Alentejo',
        dimensao: 'medio',
    },
    {
        id: 'litoral-alentejano',
        nome: 'Hospital do Litoral Alentejano (Santiago do Cacém)',
        entidade: 'ULS Litoral Alentejano',
        tipo: 'ULS',
        regiao: 'Alentejo',
        dimensao: 'medio',
    },
    // Algarve
    { id: 'algarve', nome: 'Hospital de Faro', entidade: 'ULS Algarve', tipo: 'ULS', regiao: 'Algarve', dimensao: 'grande' },
];

// Regiões vizinhas: completam a liga quando a região do jogador tem poucos hospitais
const REGIOES_VIZINHAS = {
    Norte: ['Centro'],
    Centro: ['Norte', 'Lisboa e Vale do Tejo'],
    'Lisboa e Vale do Tejo': ['Centro', 'Alentejo'],
    Alentejo: ['Algarve', 'Lisboa e Vale do Tejo'],
    Algarve: ['Alentejo', 'Lisboa e Vale do Tejo'],
};

// Hospital já escolhido no menu ao começar um jogo novo
const HOSPITAL_INICIAL = 'estuario-tejo';
// Hospital dos jogos gravados antes de se poder escolher (era o inicial nessa altura): não mudar
const HOSPITAL_JOGOS_ANTIGOS = 'leziria';

// Diretores fictícios dos hospitais rivais (sorteados por ordem, sem relação com pessoas reais)
const DIRETORES_RIVAIS = [
    'Dr. Carlos Oliveira',
    'Dra. Maria Martins',
    'Dr. António Silva',
    'Dra. Helena Sousa',
    'Dr. Jorge Pires',
    'Dra. Teresa Lobo',
    'Dr. Rui Cardoso',
    'Dra. Inês Valente',
    'Dr. Miguel Antunes',
    'Dra. Sofia Barreto',
    'Dr. Paulo Teixeira',
    'Dra. Catarina Mendes',
];
