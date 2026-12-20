// Dados: assuntos que chegam ao gabinete do diretor entre turnos (js/gabinete.js).
// Pode ser editado à mão ou por outra IA sem tocar na lógica do jogo.
//
// Cada assunto:
//   id, titulo, texto, categoria ('crise', 'reclamacao', 'orientacao', 'investimento', 'equipa')
//   probabilidade: hipótese de chegar no fecho de cada turno, se a condição se verificar
//   condicao(state, ctx): opcional; ctx = { fadigaMedia, tempos } do turno que acabou
//   prazo: turnos para decidir; se passar, aplica-se a opção com omissao: true (normalmente a pior)
//   aoChegar: efeitos aplicados logo que o assunto chega (opcional)
//   opcoes: [{ rotulo, efeitos, omissao? }]
//
// Efeitos: { budget, reputation, farmacia, modificadores: [{ tipo, valor, turnos, sector? }] }
//   budget: € a somar (negativo = custo); reputation: pontos; farmacia: stock fica neste valor (%)
//   modificadores multiplicam o motor durante N turnos:
//     afluencia (doentes que chegam), ritmo (atendimento; sector opcional), fadiga (fadiga ganha em serviço),
//     salarios (custo salarial do turno), receita (financiamento do SNS no fecho do turno)

const ASSUNTOS = [
    {
        id: 'surto-gripe',
        titulo: 'Surto de gripe na região',
        texto: 'A DGS confirma um pico de gripe no distrito. A afluência às urgências vai subir nos próximos turnos.',
        categoria: 'crise',
        probabilidade: 0.06,
        prazo: 1,
        aoChegar: { modificadores: [{ tipo: 'afluencia', valor: 1.25, turnos: 3 }] },
        opcoes: [
            {
                rotulo: 'Abrir área de contingência no Verde',
                efeitos: { budget: -25000, modificadores: [{ tipo: 'ritmo', valor: 1.3, sector: 'verde', turnos: 3 }] },
            },
            {
                rotulo: 'Pedir horário alargado aos centros de saúde',
                efeitos: { budget: -8000, modificadores: [{ tipo: 'afluencia', valor: 0.9, turnos: 3 }] },
            },
            { rotulo: 'Aguentar com os meios atuais', efeitos: { reputation: -3 }, omissao: true },
        ],
    },
    {
        id: 'reclamacao-ers',
        titulo: 'Reclamações na ERS por tempos de espera',
        texto: 'A Entidade Reguladora da Saúde pede resposta a várias reclamações sobre a espera no Sector Verde.',
        categoria: 'reclamacao',
        probabilidade: 0.5,
        condicao: (s, ctx) => (ctx.tempos?.verde ?? 0) > TEMPO_META.verde,
        prazo: 2,
        opcoes: [
            {
                rotulo: 'Responder e rever o circuito do Verde',
                efeitos: { budget: -5000, reputation: 2, modificadores: [{ tipo: 'ritmo', valor: 1.1, sector: 'verde', turnos: 2 }] },
            },
            { rotulo: 'Responder só por escrito', efeitos: { reputation: -1 } },
            { rotulo: 'Não responder', efeitos: { reputation: -5 }, omissao: true },
        ],
    },
    {
        id: 'carta-exaustao',
        titulo: 'Carta da equipa sobre exaustão',
        texto: 'Médicos e enfermeiros assinam uma carta a pedir folgas: dizem que a escala é insustentável.',
        categoria: 'equipa',
        probabilidade: 0.6,
        condicao: (s, ctx) => (ctx.fadigaMedia ?? 0) > 60,
        prazo: 1,
        opcoes: [
            {
                rotulo: 'Pagar folgas de compensação',
                efeitos: {
                    modificadores: [
                        { tipo: 'salarios', valor: 1.05, turnos: 3 },
                        { tipo: 'fadiga', valor: 0.7, turnos: 3 },
                    ],
                },
            },
            {
                rotulo: 'Agradecer e manter a escala',
                efeitos: { reputation: -1, modificadores: [{ tipo: 'fadiga', valor: 1.15, turnos: 3 }] },
                omissao: true,
            },
        ],
    },
    {
        id: 'greve-enfermagem',
        titulo: 'Pré-aviso de greve de enfermagem',
        texto: 'O sindicato entregou pré-aviso de greve. Há margem para negociar um subsídio de turno no hospital.',
        categoria: 'crise',
        probabilidade: 0.04,
        condicao: (s) => s.turnCount >= 4,
        prazo: 1,
        opcoes: [
            {
                rotulo: 'Negociar subsídio de turno',
                efeitos: { reputation: 1, modificadores: [{ tipo: 'salarios', valor: 1.04, turnos: 6 }] },
            },
            {
                rotulo: 'Garantir só serviços mínimos',
                efeitos: { reputation: -2, modificadores: [{ tipo: 'ritmo', valor: 0.8, turnos: 2 }] },
                omissao: true,
            },
        ],
    },
    {
        id: 'gerador-avariado',
        titulo: 'Gerador de emergência avariado',
        texto: 'A manutenção detetou uma avaria no gerador. Uma falha de energia pararia equipamentos críticos.',
        categoria: 'crise',
        probabilidade: 0.04,
        prazo: 1,
        opcoes: [
            { rotulo: 'Reparação urgente', efeitos: { budget: -18000 } },
            {
                rotulo: 'Adiar a reparação',
                efeitos: { reputation: -2, modificadores: [{ tipo: 'ritmo', valor: 0.85, turnos: 2 }] },
                omissao: true,
            },
        ],
    },
    {
        id: 'programa-acss',
        titulo: 'Programa de incentivos da ACSS',
        texto: 'A ACSS propõe financiamento extra a quem reportar indicadores de urgência, com mais trabalho administrativo.',
        categoria: 'orientacao',
        probabilidade: 0.05,
        prazo: 2,
        opcoes: [
            {
                rotulo: 'Aderir ao programa',
                efeitos: {
                    modificadores: [
                        { tipo: 'receita', valor: 1.08, turnos: 6 },
                        { tipo: 'fadiga', valor: 1.05, turnos: 6 },
                    ],
                },
            },
            { rotulo: 'Não aderir', efeitos: {}, omissao: true },
        ],
    },
    {
        id: 'reportagem-tv',
        titulo: 'Pedido de reportagem televisiva',
        texto: 'Uma televisão quer mostrar a urgência como exemplo de boa gestão. Mais visibilidade traz mais doentes.',
        categoria: 'orientacao',
        probabilidade: 0.08,
        condicao: (s) => s.reputation >= 90,
        prazo: 1,
        opcoes: [
            { rotulo: 'Aceitar a entrevista', efeitos: { reputation: 3, modificadores: [{ tipo: 'afluencia', valor: 1.08, turnos: 2 }] } },
            { rotulo: 'Recusar', efeitos: {}, omissao: true },
        ],
    },
    {
        id: 'rutura-farmacia',
        titulo: 'Rutura de stock no fornecedor',
        texto: 'O fornecedor avisa que vai faltar medicação. Uma encomenda de urgência sai mais cara do que o normal.',
        categoria: 'investimento',
        probabilidade: 0.5,
        condicao: (s) => s.upgrades.pharmaStock < 25,
        prazo: 1,
        opcoes: [
            { rotulo: 'Encomenda de urgência', efeitos: { budget: -20000, farmacia: 100 } },
            { rotulo: 'Esperar pela entrega normal', efeitos: { reputation: -1 }, omissao: true },
        ],
    },
    {
        id: 'mecenato',
        titulo: 'Fundação propõe doação',
        texto: 'Uma fundação local oferece um donativo para o serviço de urgência, em troca de publicidade no hospital.',
        categoria: 'investimento',
        probabilidade: 0.03,
        prazo: 2,
        opcoes: [
            { rotulo: 'Aceitar com publicidade', efeitos: { budget: 30000, reputation: -1 } },
            { rotulo: 'Recusar', efeitos: {}, omissao: true },
        ],
    },
];
