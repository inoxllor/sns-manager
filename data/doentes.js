// Dados: doentes com história (motor em js/historias.js, ecrã em js/historias-ui.js, números em HISTORIAS, js/config.js).
// Pode ser editado à mão ou por outra IA sem tocar na lógica do jogo. Pessoas e casos inventados.
//
// Cada história:
//   id, nome, emoji, sector (sala onde está), desde (turno mínimo, opcional), condicao(state) (opcional)
//   cenas: { inicio: {...}, outra: {...} }, cada uma com { texto, opcoes }
// Cada opção:
//   rotulo; efeitos: o que o jogador sabe antes de escolher (formato de data/assuntos.js, mais moral e confianca);
//   omissao: true na opção que se aplica se o turno acabar sem decisão;
//   desfechos: [{ peso, texto, efeitos?, segue? }]: sorteia-se um (peso por omissão 1; pode ser uma função de state).
//   segue: { cena, turnos } marca a cena seguinte para daí a N turnos; { cena, minutos } marca-a para o mesmo turno.

const HISTORIAS_DOENTES = [
    {
        id: 'dona-amelia',
        nome: 'Dona Amélia, 84 anos',
        emoji: '👵',
        sector: 'verde',
        cenas: {
            inicio: {
                texto: 'É a quarta visita este mês. Queixa-se de tonturas, mas os exames voltam a dar normais. A enfermeira nota que ela conhece toda a gente pelo nome e que ninguém a vem buscar.',
                opcoes: [
                    {
                        rotulo: 'Chamar a assistente social',
                        efeitos: { budget: -600 },
                        desfechos: [
                            {
                                texto: 'Afinal a Dona Amélia vive sozinha num terceiro andar sem elevador. Fica com apoio domiciliário e com o número da assistente social.',
                                segue: { cena: 'bolo', turnos: 5 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Ficar em observação esta noite',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.93, sector: 'verde', turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'De madrugada a tensão cai a pique: era a medicação trocada. Corrigiu-se a tempo e ela dorme descansada.',
                                efeitos: { reputation: 2 },
                            },
                            { texto: 'Dormiu bem, comeu a sopa toda e pediu para ficar mais um dia.', segue: { cena: 'volta', turnos: 4 } },
                        ],
                    },
                    {
                        rotulo: 'Dar alta, os exames estão normais',
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'Agradece, veste o casaco devagar e pergunta a que horas entra o turno de amanhã.',
                                segue: { cena: 'volta', turnos: 3 },
                            },
                        ],
                    },
                ],
            },
            volta: {
                texto: 'A Dona Amélia voltou, desta vez de ambulância: caiu nas escadas do prédio e partiu a anca. Esteve duas horas à espera que alguém a ouvisse.',
                opcoes: [
                    {
                        rotulo: 'Operar cedo e tratar do regresso a casa',
                        efeitos: { budget: -2500 },
                        desfechos: [
                            {
                                texto: 'Foi operada no próprio dia. A reabilitação corre bem e a casa vai ter corrimão.',
                                efeitos: { reputation: 2 },
                                segue: { cena: 'bolo', turnos: 6 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Seguir a lista de espera da ortopedia',
                        omissao: true,
                        desfechos: [
                            {
                                peso: 2,
                                texto: 'Esperou quatro dias por bloco. A sobrinha escreveu ao Livro de Reclamações, página e meia.',
                                efeitos: { reputation: -2 },
                            },
                            { peso: 1, texto: 'Abriu uma vaga no bloco nessa tarde. Teve sorte, e ela sabe disso.' },
                        ],
                    },
                ],
            },
            bolo: {
                texto: 'A Dona Amélia apareceu à porta da urgência. Não está doente: traz um bolo de laranja para a equipa e quer saber se a enfermeira Rita já casou.',
                opcoes: [
                    {
                        rotulo: 'Fazer uma pausa de dez minutos com a equipa',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.97, turnos: 1 }] },
                        desfechos: [{ texto: 'O bolo durou quatro minutos. A boa disposição durou o turno todo.', efeitos: { moral: 4 } }],
                    },
                    {
                        rotulo: 'Agradecer e guardar o bolo para depois',
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'Sobrou uma fatia para o turno da noite, com um bilhete a dizer "não é do Sr. Diretor".',
                                efeitos: { moral: 2 },
                            },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'autarca-com-pressa',
        nome: 'O senhor presidente da Câmara',
        emoji: '🤵',
        sector: 'verde',
        cenas: {
            inicio: {
                texto: 'Torceu o tornozelo numa inauguração. Pulseira verde. O assessor lembra que há uma fita para cortar às cinco e que o senhor presidente "conhece bem o senhor ministro". A sala de espera está a ouvir.',
                opcoes: [
                    {
                        rotulo: 'Passá-lo à frente',
                        efeitos: { confianca: 2 },
                        desfechos: [
                            { peso: 2, texto: 'Saiu em vinte minutos. Alguém filmou tudo.', segue: { cena: 'video', turnos: 1 } },
                            { peso: 1, texto: 'Saiu em vinte minutos e, milagre, ninguém reparou.' },
                        ],
                    },
                    {
                        rotulo: 'Espera como toda a gente',
                        omissao: true,
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'Esperou três horas, conversou com metade da sala e saiu a elogiar a triagem. Rendeu-lhe votos.',
                                efeitos: { reputation: 3 },
                            },
                            {
                                peso: 1,
                                texto: 'Esperou três horas. O assessor fez onze chamadas, uma delas para a tutela.',
                                efeitos: { confianca: -3, reputation: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Explicar-lhe a triagem de Manchester',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.95, sector: 'triagem', turnos: 1 }] },
                        desfechos: [
                            {
                                peso: 3,
                                texto: 'Ouviu tudo com atenção e pediu o folheto para a Assembleia Municipal.',
                                efeitos: { reputation: 1, confianca: 1 },
                            },
                            { peso: 1, texto: 'Ouviu tudo. Depois perguntou se era ali que se tirava a senha para passar à frente.' },
                        ],
                    },
                ],
            },
            video: {
                texto: 'O vídeo do presidente da Câmara a passar à frente de uma senhora com uma perna ao alto tem 200 mil visualizações. Os jornais pedem uma reação.',
                opcoes: [
                    {
                        rotulo: 'Assumir o erro e pedir desculpa à senhora',
                        desfechos: [
                            {
                                texto: 'A senhora aceitou as desculpas em direto. O assunto morreu ao fim do dia.',
                                efeitos: { reputation: -1, confianca: -1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Dizer que foi um critério clínico',
                        omissao: true,
                        desfechos: [
                            { peso: 2, texto: 'Um ortopedista reformado explicou na televisão que não foi.', efeitos: { reputation: -5 } },
                            {
                                peso: 1,
                                texto: 'Ninguém acreditou, mas nessa tarde demitiu-se um treinador e o país mudou de assunto.',
                                efeitos: { reputation: -1 },
                            },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'febre-do-tomas',
        nome: 'Tomás, 22 anos',
        emoji: '🎒',
        sector: 'amarelo',
        cenas: {
            inicio: {
                texto: 'Febre alta há três dias, arrepios e dores no corpo. Metade da sala de espera tem gripe, mas ele voltou há duas semanas de um voluntariado em Moçambique. Só o disse quando ia a sair.',
                opcoes: [
                    {
                        rotulo: 'Pedir já o teste da malária',
                        efeitos: { budget: -400 },
                        desfechos: [
                            {
                                peso: 3,
                                texto: 'Positivo. Começou o tratamento em menos de uma hora. A interna que fez a pergunta certa não vai esquecer este dia.',
                                efeitos: { reputation: 3, moral: 1 },
                            },
                            { peso: 1, texto: 'Negativo: era mesmo gripe. Mas ninguém dormiria descansado sem saber.' },
                        ],
                    },
                    {
                        rotulo: 'Ligar a um infeciologista do hospital de referência',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.95, sector: 'amarelo', turnos: 1 }] },
                        desfechos: [
                            {
                                texto: '"Faça a gota espessa e não o deixe ir embora." Era malária. Ficou internado e salvou-se uma semana de cuidados intensivos.',
                                efeitos: { reputation: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Paracetamol e repouso, como aos outros',
                        omissao: true,
                        desfechos: [
                            { peso: 2, texto: 'Foi para casa com uma receita e um atestado.', segue: { cena: 'grave', turnos: 2 } },
                            { peso: 1, texto: 'Foi para casa e melhorou em dois dias. Era gripe.' },
                        ],
                    },
                ],
            },
            grave: {
                texto: 'O Tomás voltou numa maca, confuso e amarelo. É malária grave. A mãe quer saber porque é que ninguém lhe fez o teste há dois dias.',
                opcoes: [
                    {
                        rotulo: 'Dizer a verdade à mãe e abrir um inquérito',
                        efeitos: { budget: -1500 },
                        desfechos: [
                            {
                                texto: 'O Tomás recuperou. A pergunta "viajou nos últimos meses?" passou a fazer parte da triagem.',
                                efeitos: { reputation: -1, modificadores: [{ tipo: 'ritmo', valor: 1.03, sector: 'triagem', turnos: 14 }] },
                            },
                        ],
                    },
                    {
                        rotulo: 'Remeter para o gabinete jurídico',
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'O Tomás recuperou. O processo na Entidade Reguladora também está de boa saúde.',
                                efeitos: { reputation: -4, budget: -3000 },
                            },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'azia-do-joaquim',
        nome: 'Sr. Joaquim, 58 anos',
        emoji: '🧔',
        sector: 'laranja',
        cenas: {
            inicio: {
                texto: '"É só azia, foi do chouriço." Está suado, tem a mão no peito e a mulher diz que ele nunca se queixa. Quer ir embora ver o jogo.',
                opcoes: [
                    {
                        rotulo: 'Eletrocardiograma já, à frente dos outros',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.94, sector: 'laranja', turnos: 1 }] },
                        desfechos: [
                            {
                                peso: 3,
                                texto: 'Enfarte em curso. Foi para a hemodinâmica em 40 minutos e viu a segunda parte nos cuidados intensivos.',
                                efeitos: { reputation: 3 },
                                segue: { cena: 'obrigado', turnos: 7 },
                            },
                            { peso: 1, texto: 'O coração está ótimo. Era mesmo do chouriço.' },
                        ],
                    },
                    {
                        rotulo: 'Analgésico e esperar pela vez',
                        omissao: true,
                        desfechos: [
                            {
                                peso: 2,
                                texto: 'Desmaiou à porta da casa de banho. Foi reanimado, mas ficou com sequelas.',
                                efeitos: { reputation: -3, moral: -2 },
                            },
                            { peso: 1, texto: 'A dor passou. Saiu a tempo dos penáltis.' },
                        ],
                    },
                    {
                        rotulo: 'Pedir à mulher que o convença a ficar',
                        desfechos: [
                            {
                                peso: 3,
                                texto: 'Bastou um olhar. Ficou, fez os exames e apanhou-se o enfarte no início.',
                                efeitos: { reputation: 2 },
                                segue: { cena: 'obrigado', turnos: 7 },
                            },
                            {
                                peso: 1,
                                texto: 'Discutiram, ele assinou a saída e foi ver o jogo. O INEM trouxe-o de volta ao intervalo.',
                                efeitos: { reputation: -1 },
                            },
                        ],
                    },
                ],
            },
            obrigado: {
                texto: 'O Sr. Joaquim, menos oito quilos, veio agradecer. É empreiteiro e pergunta se o hospital precisa de alguma coisa.',
                opcoes: [
                    {
                        rotulo: 'Pedir que pinte a sala de espera',
                        desfechos: [
                            {
                                texto: 'Pintou-a num fim de semana, de amarelo-clarinho. Os doentes dizem que o tempo passa mais depressa.',
                                efeitos: { reputation: 3 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Pedir um donativo para a farmácia',
                        desfechos: [
                            { texto: 'Passou um cheque e fez questão de o entregar em mão, com fotografia.', efeitos: { budget: 5000 } },
                        ],
                    },
                    {
                        rotulo: 'Dizer que já chega vê-lo com saúde',
                        omissao: true,
                        desfechos: [
                            { texto: 'Deu um abraço a toda a gente, incluindo a um doente que só passava.', efeitos: { moral: 3 } },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'leonor-e-a-peca',
        nome: 'Leonor, 5 anos',
        emoji: '👧',
        sector: 'verde',
        cenas: {
            inicio: {
                texto: 'Tem uma peça de construção no nariz. "Era para ver se cabia." O pai está mais pálido do que ela.',
                opcoes: [
                    {
                        rotulo: 'Deixar a enfermeira mais velha tentar o truque',
                        desfechos: [
                            {
                                peso: 4,
                                texto: 'Tapou uma narina, soprou e a peça voou pela sala. A Leonor quer repetir.',
                                efeitos: { reputation: 1, moral: 2 },
                            },
                            {
                                peso: 1,
                                texto: 'A peça subiu mais um bocadinho. Chamou-se o especialista na mesma.',
                                efeitos: { budget: -500 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Chamar o otorrino de prevenção',
                        efeitos: { budget: -500 },
                        desfechos: [{ texto: 'Dois minutos com uma pinça. Afinal eram duas peças.', efeitos: { reputation: 1 } }],
                    },
                    {
                        rotulo: 'Esperar pela vez, não é urgente',
                        omissao: true,
                        desfechos: [
                            { peso: 1, texto: 'Ao fim de três horas espirrou e o assunto resolveu-se sozinho.' },
                            { peso: 1, texto: 'Ao fim de três horas, o irmão também tinha uma.', efeitos: { reputation: -1 } },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'alta-do-americo',
        nome: 'Sr. Américo, 67 anos',
        emoji: '👨‍🌾',
        sector: 'amarelo',
        cenas: {
            inicio: {
                texto: 'Tem uma infeção que precisa de antibiótico na veia, mas quer assinar a alta e ir para casa. "Quem é que me trata das ovelhas?"',
                opcoes: [
                    {
                        rotulo: 'Propor hospitalização domiciliária',
                        efeitos: { budget: -1200 },
                        desfechos: [
                            {
                                texto: 'O enfermeiro vai lá duas vezes por dia. Já sabe o nome de onze ovelhas.',
                                efeitos: { reputation: 3 },
                                segue: { cena: 'queijo', turnos: 6 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Ligar à filha',
                        desfechos: [
                            {
                                peso: 2,
                                texto: 'A filha ficou com as ovelhas e ele ficou internado, contrariado e a melhorar.',
                                efeitos: { reputation: 1 },
                            },
                            {
                                peso: 1,
                                texto: 'A filha está em França e ficou preocupadíssima. Ele assinou a alta na mesma.',
                                segue: { cena: 'sepsis', turnos: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Deixá-lo assinar, está no seu direito',
                        omissao: true,
                        desfechos: [{ texto: 'Assinou com letra firme e saiu a pé para a paragem.', segue: { cena: 'sepsis', turnos: 2 } }],
                    },
                ],
            },
            sepsis: {
                texto: 'Um vizinho trouxe o Sr. Américo na caixa da carrinha. A infeção espalhou-se: febre de 40, tensão baixíssima.',
                opcoes: [
                    {
                        rotulo: 'Juntar toda a equipa dos Laranjas à volta dele',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.9, sector: 'laranja', turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'Foi por pouco. Acordou a perguntar pelas ovelhas.',
                                efeitos: { reputation: 2, moral: 2 },
                                segue: { cena: 'queijo', turnos: 7 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Tratar pela ordem da triagem',
                        omissao: true,
                        desfechos: [
                            { peso: 1, texto: 'Aguentou-se, com três semanas de internamento pela frente.' },
                            {
                                peso: 1,
                                texto: 'Ficou com lesão nos rins. A equipa anda a rever o que podia ter feito.',
                                efeitos: { reputation: -2, moral: -2 },
                            },
                        ],
                    },
                ],
            },
            queijo: {
                texto: 'Chegou uma caixa de esferovite com o nome do diretor. São seis queijos da serra e um bilhete: "Para os senhores doutores. As ovelhas também agradecem."',
                opcoes: [
                    {
                        rotulo: 'Repartir pelos turnos todos',
                        omissao: true,
                        desfechos: [
                            { texto: 'Houve quem viesse de folga. A copa cheira a queijo e ninguém se queixa.', efeitos: { moral: 4 } },
                        ],
                    },
                    {
                        rotulo: 'Declarar a oferta e doar ao banco alimentar',
                        desfechos: [
                            {
                                texto: 'A comissão de ética mandou um elogio por escrito. A equipa mandou outro tipo de mensagem.',
                                efeitos: { confianca: 2, moral: -1 },
                            },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'ines-e-o-bebe',
        nome: 'Inês, 31 anos, grávida de 39 semanas',
        emoji: '🤰',
        sector: 'laranja',
        desde: 3,
        cenas: {
            inicio: {
                texto: 'A maternidade está fechada este fim de semana por falta de obstetras. A Inês tem contrações de quatro em quatro minutos e a maternidade aberta mais próxima fica a 50 minutos.',
                opcoes: [
                    {
                        rotulo: 'Fazer o parto aqui',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.88, sector: 'laranja', turnos: 1 }] },
                        desfechos: [
                            {
                                peso: 4,
                                texto: 'Três quilos e duzentos, com palmas de toda a urgência. Disseram que se ia chamar Manchester. Estavam a brincar: chama-se Clara.',
                                efeitos: { reputation: 4, moral: 4 },
                                segue: { cena: 'foto', turnos: 9 },
                            },
                            {
                                peso: 1,
                                texto: 'Houve uma complicação e a equipa portou-se à altura. Mãe e filha bem, equipa de rastos.',
                                efeitos: { reputation: 2, moral: -1 },
                                segue: { cena: 'foto', turnos: 9 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Transferir já de ambulância, com enfermeira',
                        efeitos: { budget: -900 },
                        desfechos: [
                            { peso: 2, texto: 'Chegaram a tempo. Por seis minutos.', efeitos: { reputation: 1 } },
                            {
                                peso: 1,
                                texto: 'A Clara nasceu na área de serviço, ao quilómetro 83. Está tudo bem e está em todos os telejornais.',
                                efeitos: { reputation: -2 },
                                segue: { cena: 'foto', turnos: 9 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Pedir-lhe que vá pelos seus meios',
                        omissao: true,
                        desfechos: [
                            { peso: 1, texto: 'O marido conduziu depressa demais, mas chegaram.', efeitos: { reputation: -1 } },
                            {
                                peso: 1,
                                texto: 'A Clara nasceu no banco de trás de um utilitário. A ministra quer explicações.',
                                efeitos: { reputation: -4, confianca: -4 },
                            },
                        ],
                    },
                ],
            },
            foto: {
                texto: 'A Inês mandou uma fotografia da Clara com um babygrow que diz "Nasci na urgência". Pergunta se a pode pôr nas redes sociais com o nome do hospital.',
                opcoes: [
                    {
                        rotulo: 'Claro que sim',
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'Foi a publicação mais partilhada do mês. Está também na porta do frigorífico da copa.',
                                efeitos: { reputation: 2, moral: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Aproveitar para pedir mais obstetras à tutela',
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'A tutela prometeu um concurso. E mandou, por conta, uma verba para a urgência.',
                                efeitos: { budget: 6000, confianca: -1 },
                            },
                            { peso: 1, texto: 'A tutela prometeu um grupo de trabalho.', efeitos: { confianca: -2, reputation: 1 } },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'agressao-na-triagem',
        nome: 'Rui, enfermeiro da triagem',
        emoji: '🧑‍⚕️',
        sector: 'triagem',
        desde: 2,
        cenas: {
            inicio: {
                texto: 'Um familiar perdeu a cabeça com a espera e empurrou o Rui contra o balcão. O Rui diz que está bem, mas tem as mãos a tremer. A equipa parou a olhar para ti.',
                opcoes: [
                    {
                        rotulo: 'Chamar a polícia e mandar o Rui descansar',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.88, sector: 'triagem', turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'O Rui apresentou queixa com a direção ao lado. A equipa reparou em quem lá estava.',
                                efeitos: { moral: 5 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Pôr um segurança na triagem durante uma semana',
                        efeitos: { budget: -3500 },
                        desfechos: [
                            {
                                texto: 'O segurança tem dois metros e oferece rebuçados às crianças. Não houve mais problemas.',
                                efeitos: { moral: 4, reputation: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Acalmar o familiar e seguir em frente',
                        omissao: true,
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'Pediu desculpa a chorar: era a mãe dele. O Rui aceitou, mas a equipa acha que foi pouco.',
                                efeitos: { moral: -2 },
                            },
                            {
                                peso: 1,
                                texto: 'Voltou a acontecer uma hora depois, com outro. O sindicato já sabe.',
                                efeitos: { moral: -4, reputation: -1 },
                            },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'firmino-sem-familia',
        nome: 'Sr. Firmino, 79 anos',
        emoji: '👴',
        sector: 'amarelo',
        cenas: {
            inicio: {
                texto: 'Tem alta clínica desde ontem. O número que a família deixou não está atribuído. Ocupa uma maca, sorri a toda a gente e pergunta pelo jantar.',
                opcoes: [
                    {
                        rotulo: 'Pagar um lugar temporário num lar',
                        efeitos: { budget: -2500 },
                        desfechos: [
                            {
                                texto: 'O lar fica perto do rio. Mandou um postal com um barco desenhado.',
                                efeitos: { reputation: 2 },
                                segue: { cena: 'neta', turnos: 5 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Pedir ajuda à Junta de Freguesia',
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'A Junta descobriu uma neta em Setúbal que não sabia de nada. Vem buscá-lo amanhã.',
                                efeitos: { reputation: 2 },
                            },
                            {
                                peso: 1,
                                texto: 'A Junta abriu um processo. O processo tem 60 dias úteis para responder.',
                                segue: { cena: 'ainda-ca', turnos: 3 },
                                efeitos: { modificadores: [{ tipo: 'internamento', valor: 0.95, turnos: 3 }] },
                            },
                        ],
                    },
                    {
                        rotulo: 'Deixá-lo ficar mais uns dias',
                        omissao: true,
                        efeitos: { modificadores: [{ tipo: 'internamento', valor: 0.95, turnos: 3 }] },
                        desfechos: [
                            {
                                texto: 'Já ajuda a distribuir os tabuleiros. A maca continua ocupada.',
                                segue: { cena: 'ainda-ca', turnos: 3 },
                            },
                        ],
                    },
                ],
            },
            'ainda-ca': {
                texto: 'O Sr. Firmino ainda cá está. Ensinou a sueca a dois internos e apanhou uma tosse que não tinha quando chegou.',
                opcoes: [
                    {
                        rotulo: 'Pagar agora o lugar no lar',
                        efeitos: { budget: -2500 },
                        desfechos: [
                            {
                                texto: 'Despediu-se de toda a gente, uma a uma. Demorou quarenta minutos.',
                                efeitos: { reputation: 1, moral: 1 },
                                segue: { cena: 'neta', turnos: 5 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Contar o caso à comunicação social',
                        omissao: true,
                        desfechos: [
                            { peso: 1, texto: 'A neta viu a reportagem e veio buscá-lo no mesmo dia.', efeitos: { reputation: 1 } },
                            {
                                peso: 1,
                                texto: 'A reportagem chamou-lhe "o homem que mora na urgência". A tutela não gostou.',
                                efeitos: { reputation: -2, confianca: -2 },
                            },
                        ],
                    },
                ],
            },
            neta: {
                texto: 'Uma rapariga procura "o avô Firmino". Zangaram-se há dez anos e viu o nome dele num postal com um barco.',
                opcoes: [
                    {
                        rotulo: 'Levá-la lá pessoalmente',
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'Ele perguntou-lhe se já tinha jantado. Foi o melhor que o turno teve.',
                                efeitos: { moral: 3, reputation: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Dar-lhe a morada do lar',
                        desfechos: [{ texto: 'Foi logo. Agora visita-o aos domingos.', efeitos: { reputation: 1 } }],
                    },
                ],
            },
        },
    },
    {
        id: 'direto-da-bia',
        nome: 'Bia, 24 anos, 310 mil seguidores',
        emoji: '🤳',
        sector: 'verde',
        desde: 2,
        cenas: {
            inicio: {
                texto: 'Está a fazer um direto da sala de espera: "Quatro horas, malta. Quatro." Veio por uma alergia ao verniz das unhas. Atrás dela veem-se outros doentes.',
                opcoes: [
                    {
                        rotulo: 'Ir lá explicar porque se espera',
                        desfechos: [
                            {
                                peso: 2,
                                texto: 'Explicaste as cores das pulseiras para 9 mil pessoas. Agora há quem ligue para o SNS 24 antes de vir.',
                                efeitos: { reputation: 2, modificadores: [{ tipo: 'afluencia', valor: 0.95, turnos: 3 }] },
                            },
                            { peso: 1, texto: 'Gaguejaste. Já és um meme, mas simpático.', efeitos: { moral: 2 } },
                        ],
                    },
                    {
                        rotulo: 'Pedir que desligue, há doentes na imagem',
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'Desligou, pediu desculpa e desfocou as caras. Os doentes agradeceram.',
                                efeitos: { reputation: 1 },
                            },
                            {
                                peso: 1,
                                texto: '"Estão a censurar-me!" O direto passou de 9 para 60 mil pessoas.',
                                efeitos: { reputation: -2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Não fazer nada',
                        omissao: true,
                        desfechos: [
                            { peso: 1, texto: 'Aborreceu-se e foi-se embora. O verniz era da marca dela.' },
                            {
                                peso: 1,
                                texto: 'Um doente reconheceu-se no vídeo e apresentou queixa por violação de privacidade.',
                                efeitos: { reputation: -2, budget: -1000 },
                            },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'bombeira-marta',
        nome: 'Marta, 29 anos, bombeira',
        emoji: '👩‍🚒',
        sector: 'reanima',
        desde: 4,
        cenas: {
            inicio: {
                texto: 'Trouxe às costas um colega de um armazém em chamas e só depois reparou nas próprias mãos. Queimaduras graves. A unidade de queimados tem uma vaga, mas já há outro hospital a pedi-la.',
                opcoes: [
                    {
                        rotulo: 'Pedir o helicóptero',
                        efeitos: { budget: -4000 },
                        desfechos: [
                            {
                                texto: 'Chegou em 35 minutos e ficou com a vaga. O quartel inteiro foi à porta da urgência agradecer.',
                                efeitos: { reputation: 4 },
                                segue: { cena: 'regresso', turnos: 10 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Estabilizar aqui e transferir por estrada',
                        omissao: true,
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'A vaga ainda lá estava. Vai ficar bem.',
                                efeitos: { reputation: 1 },
                                segue: { cena: 'regresso', turnos: 10 },
                            },
                            {
                                peso: 1,
                                texto: 'A vaga já não existia. Ficou cá uma semana, tratada por quem nunca tinha visto uma queimadura assim.',
                                efeitos: { reputation: -2, moral: -1 },
                                segue: { cena: 'regresso', turnos: 12 },
                            },
                        ],
                    },
                ],
            },
            regresso: {
                texto: 'A Marta voltou, com as mãos enluvadas e um convite: o quartel quer dar formação de evacuação à equipa da urgência. De graça.',
                opcoes: [
                    {
                        rotulo: 'Aceitar e parar uma hora para treinar',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.95, turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'Evacuaram a sala dos Amarelos em sete minutos. Ninguém sabia que se conseguia.',
                                efeitos: { moral: 3, modificadores: [{ tipo: 'ritmo', valor: 1.03, turnos: 7 }] },
                            },
                        ],
                    },
                    {
                        rotulo: 'Agradecer, mas hoje não dá',
                        omissao: true,
                        desfechos: [
                            { texto: 'Ela compreende. Deixou o contacto e um autocolante no monitor da triagem.', efeitos: { moral: 1 } },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'casal-ingles',
        nome: 'Margaret e John, turistas',
        emoji: '🧳',
        sector: 'amarelo',
        cenas: {
            inicio: {
                texto: 'Vieram ver azulejos. O John está confuso e fala arrastado há meia hora; a Margaret só fala inglês com sotaque de Glasgow e ninguém percebe se ele toma anticoagulantes.',
                opcoes: [
                    {
                        rotulo: 'Procurar quem os entenda no hospital',
                        desfechos: [
                            {
                                peso: 3,
                                texto: 'O segurança trabalhou doze anos em Glasgow. Em dois minutos soube-se tudo e o AVC foi tratado a tempo.',
                                efeitos: { reputation: 3, moral: 1 },
                                segue: { cena: 'postal', turnos: 8 },
                            },
                            {
                                peso: 1,
                                texto: 'Ninguém percebeu metade. A outra metade chegou para o tratar, com menos tempo do que devia.',
                            },
                        ],
                    },
                    {
                        rotulo: 'Ligar para o serviço de tradução',
                        efeitos: { budget: -300 },
                        desfechos: [
                            {
                                texto: 'A tradutora demorou quinze minutos e valeu cada um deles.',
                                efeitos: { reputation: 2 },
                                segue: { cena: 'postal', turnos: 8 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Esperar pela TAC antes de decidir',
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'A TAC confirmou o AVC, já fora da janela de tratamento. O consulado pediu um relatório.',
                                efeitos: { reputation: -2 },
                            },
                        ],
                    },
                ],
            },
            postal: {
                texto: 'Chegou um postal da Escócia: "John is walking again. You people are magic." Traz uma nota de vinte libras "para o café".',
                opcoes: [
                    {
                        rotulo: 'Pôr o postal na parede da copa',
                        omissao: true,
                        desfechos: [{ texto: 'A parede já tem mais postais do que tinta à vista.', efeitos: { moral: 2 } }],
                    },
                    {
                        rotulo: 'Mandar uma cópia à tutela',
                        desfechos: [{ texto: 'Foi citado num discurso, com o nome do hospital quase certo.', efeitos: { confianca: 2 } }],
                    },
                ],
            },
        },
    },
];
