// Imprensa (js/imprensa.js; números em IMPRENSA, js/config.js). {hospital}, {valor} e {nome} são substituídos.
// tom: 'boa' ou 'ma'. Uma notícia má abre uma conferência de imprensa com a pergunta e as respostas do tipo.
// Efeitos das respostas: reputacao (pontos), confianca (confiança da tutela) e moral (de toda a equipa).
const NOTICIAS = {
    mortes: {
        tom: 'ma',
        titulo: '{hospital}: {valor} mortes na urgência num só turno',
        pergunta: 'Houve {valor} mortes no último turno. A urgência está preparada para os doentes graves?',
        respostas: [
            { texto: 'Assumo a responsabilidade e abrimos um inquérito interno.', efeitos: { reputacao: 2, confianca: 2, moral: -3 } },
            { texto: 'Faltam meios: a tutela tem de reforçar a equipa.', efeitos: { reputacao: 1, confianca: -6, moral: 4 } },
            { texto: 'São casos muito graves; a equipa fez tudo o que podia.', efeitos: { reputacao: -2, confianca: 0, moral: 5 } },
        ],
    },
    caos: {
        tom: 'ma',
        titulo: '{hospital}: caos na urgência, doentes Laranja esperam {valor} minutos',
        pergunta: 'Os doentes urgentes esperam {valor} minutos. O que vai mudar?',
        respostas: [
            { texto: 'Vamos reforçar as escalas já na próxima semana.', efeitos: { reputacao: 2, confianca: 1, moral: -2 } },
            {
                texto: 'A afluência foi excecional; peço aos utentes que usem a linha SNS 24.',
                efeitos: { reputacao: 0, confianca: 2, moral: 0 },
            },
            { texto: 'O problema é a falta de camas de internamento no hospital.', efeitos: { reputacao: 1, confianca: -4, moral: 3 } },
        ],
    },
    saidas: {
        tom: 'ma',
        titulo: '{hospital}: médicos e enfermeiros saem para o privado',
        pergunta: '{nome} saiu da equipa. Os profissionais estão a abandonar o SNS?',
        respostas: [
            { texto: 'Vamos rever salários e horários com a equipa.', efeitos: { reputacao: 1, confianca: -2, moral: 6 } },
            { texto: 'Saídas pontuais; estamos a contratar.', efeitos: { reputacao: 0, confianca: 2, moral: -2 } },
            { texto: 'Quem sai não fazia falta.', efeitos: { reputacao: -3, confianca: 0, moral: -8 } },
        ],
    },
    lider: { tom: 'boa', titulo: '{hospital} fecha o mês em 1.º lugar na Liga SNS' },
    recorde: { tom: 'boa', titulo: '{hospital}: urgência com todos os tempos dentro da meta' },
};
// Sem resposta até ao prazo, a imprensa escreve "a direção recusou comentar"
const SEM_COMENTARIOS = { reputacao: -2, confianca: -1, moral: 0 };
