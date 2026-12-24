// Dados: rede regional (motor em js/rede.js, ecrã em js/rede-ui.js, números em REDE, js/config.js).
// Pedidos que os hospitais vizinhos fazem entre turnos. {vizinho} é trocado pelo nome do hospital.
//   aceitar: efeitos para nós (formato de data/assuntos.js); memoria: o que o vizinho guarda, conforme a resposta.
// Quem pede, quando pede e quanto a relação muda está em REDE.

const PEDIDOS_REDE = [
    {
        id: 'ambulancias',
        texto: 'Estamos a abarrotar. Conseguem ficar com as nossas ambulâncias no próximo turno?',
        rotulo: 'Receber as ambulâncias',
        aceitar: { budget: 3000, modificadores: [{ tipo: 'afluencia', valor: 1.12, turnos: 1 }] },
        memoria: { sim: 'Ficaste com as ambulâncias deles', nao: 'Recusaste as ambulâncias deles' },
    },
    {
        id: 'camas',
        texto: 'Temos onze doentes em macas no corredor. Emprestam-nos umas camas de internamento por dois turnos?',
        rotulo: 'Emprestar as camas',
        aceitar: { budget: 4500, modificadores: [{ tipo: 'internamento', valor: 0.88, turnos: 2 }] },
        memoria: { sim: 'Emprestaste-lhes camas', nao: 'Não lhes emprestaste camas' },
    },
    {
        id: 'equipa',
        texto: 'Metade da equipa está de baixa com gastroenterite. Foi do bar, mas não digam nada. Dispensam-nos alguém?',
        rotulo: 'Dispensar uma equipa por um turno',
        aceitar: { budget: 2000, modificadores: [{ tipo: 'ritmo', valor: 0.95, turnos: 1 }] },
        memoria: { sim: 'Mandaste-lhes uma equipa', nao: 'Deixaste-os sem equipa' },
    },
    {
        id: 'farmacia',
        texto: 'Acabou-nos o soro e o fornecedor diz que "vai a caminho" desde terça-feira. Têm algum que nos emprestem?',
        rotulo: 'Partilhar o stock',
        aceitar: { budget: -2500, reputation: 1 },
        memoria: { sim: 'Partilhaste o soro', nao: 'Guardaste o soro para ti' },
    },
    {
        id: 'tac',
        texto: 'A nossa TAC avariou e a peça vem da Alemanha, de camião. Podemos mandar-vos os exames mais urgentes?',
        rotulo: 'Fazer os exames deles',
        aceitar: { budget: 3500, modificadores: [{ tipo: 'fadiga', valor: 1.12, turnos: 1 }] },
        memoria: { sim: 'Fizeste-lhes os exames', nao: 'Não lhes fizeste os exames' },
    },
];

// O que acontece sem pedir nada, quando a relação está nos extremos
const GESTOS_REDE = {
    ma: {
        texto: 'desviou ambulâncias para a tua urgência sem avisar. Lá não se esqueceram.',
        efeitos: { modificadores: [{ tipo: 'afluencia', valor: 1.08, turnos: 1 }] },
    },
    boa: {
        texto: 'abriu-te camas de internamento, sem ninguém pedir. Amigos são para isto.',
        efeitos: { modificadores: [{ tipo: 'internamento', valor: 1.15, turnos: 2 }] },
    },
};
