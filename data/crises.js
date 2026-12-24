// Dados: crises em cadeia (motor em js/historias.js, ecrã em js/historias-ui.js, números em CRISE, js/config.js).
// Mesmo formato de data/doentes.js, sem sector: a crise é do hospital inteiro. Cada escolha abre a cena seguinte, em
// geral no mesmo turno (segue.minutos), por isso o que se decide primeiro muda o que se pode decidir depois.
// Casos inventados.

// O gerador ficou por reparar no Gabinete (assunto gerador-avariado, data/assuntos.js) nas últimas quatro semanas?
function geradorPorReparar(s) {
    const ultima = s.gabinete.historico.find((h) => h.id === 'gerador-avariado');
    return !!ultima && ultima.opcao === 'Adiar a reparação' && s.turnCount - ultima.turno <= 56;
}

const CRISES = [
    {
        id: 'ataque-informatico',
        nome: 'Ataque informático',
        emoji: '💻',
        cenas: {
            inicio: {
                texto: 'Os computadores da triagem mostram todos a mesma caveira. "Os vossos ficheiros foram cifrados." O informático de serviço está pálido e pergunta o que se desliga primeiro.',
                opcoes: [
                    {
                        rotulo: 'Desligar tudo e voltar ao papel',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.88, turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'Os ecrãs apagam-se um a um. O ataque parou ali, e a urgência também abrandou.',
                                segue: { cena: 'papel', minutos: 60 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Isolar só as máquinas atingidas',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.95, turnos: 1 }] },
                        desfechos: [
                            {
                                peso: 3,
                                texto: 'Cortaram a rede a tempo. O laboratório escapou, a triagem trabalha à mão.',
                                segue: { cena: 'papel', minutos: 60 },
                            },
                            {
                                peso: 2,
                                texto: 'Faltou uma: o portátil do bar, que afinal estava ligado à rede clínica.',
                                segue: { cena: 'alastrou', minutos: 60 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Reiniciar e ver se passa',
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'Não passou. Reiniciou também a caveira, agora com música.',
                                segue: { cena: 'alastrou', minutos: 60 },
                            },
                        ],
                    },
                ],
            },
            alastrou: {
                texto: 'Já chegou ao laboratório e às imagens. Os atacantes pedem €30 000 e dão duas horas. Escrevem num português impecável, melhor do que o das nossas circulares.',
                opcoes: [
                    {
                        rotulo: 'Pagar o resgate',
                        efeitos: { budget: -30000 },
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'A chave funcionou. Ainda perguntaram se queríamos avaliar o serviço de 1 a 5.',
                                segue: { cena: 'dados', turnos: 2 },
                            },
                            {
                                peso: 1,
                                texto: 'A chave abriu metade dos ficheiros. A outra metade custa mais €30 000. Ninguém vai pagar.',
                                segue: { cena: 'papel', minutos: 45 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Não pagar e desligar tudo agora',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.82, turnos: 1 }] },
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'O hospital ficou às escuras, digitalmente falando. A Polícia Judiciária vem a caminho.',
                                efeitos: { confianca: 2 },
                                segue: { cena: 'papel', minutos: 45 },
                            },
                        ],
                    },
                ],
            },
            papel: {
                texto: 'Voltaram as folhas de triagem em papel químico. Só a enfermeira Lurdes, a três meses da reforma, sabe preenchê-las, e sorri pela primeira vez desde 2009.',
                opcoes: [
                    {
                        rotulo: 'Pôr a Lurdes a ensinar toda a gente',
                        desfechos: [
                            {
                                texto: 'Em vinte minutos a equipa domina o papel químico. A Lurdes exige que lhe chamem "professora".',
                                efeitos: { moral: 3 },
                                segue: { cena: 'copias', turnos: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Pagar a estafetas para levar os papéis',
                        efeitos: { budget: -2500, modificadores: [{ tipo: 'ritmo', valor: 1.08, turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'Os pedidos de análises andam de patins pelos corredores. Um deles ganhou alcunha: Wi-Fi.',
                                segue: { cena: 'copias', turnos: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Cada sala que se organize',
                        omissao: true,
                        efeitos: { modificadores: [{ tipo: 'fadiga', valor: 1.1, turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'Os Verdes usam post-its, os Laranjas um quadro branco. Funciona, mas cansa.',
                                segue: { cena: 'copias', turnos: 1 },
                            },
                        ],
                    },
                ],
            },
            copias: {
                texto: 'Hora de repor os sistemas. Há uma cópia de segurança de ontem, talvez contaminada, e outra de há três semanas, de certeza limpa.',
                opcoes: [
                    {
                        rotulo: 'Repor a cópia de ontem',
                        desfechos: [
                            {
                                peso: 3,
                                texto: 'Estava limpa. Tudo volta como se nada fosse, menos a password de toda a gente.',
                                efeitos: { reputation: 1 },
                            },
                            {
                                peso: 2,
                                texto: 'Vinha com a caveira lá dentro. Foi preciso repetir tudo com a cópia antiga.',
                                efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.9, turnos: 1 }] },
                                segue: { cena: 'dados', turnos: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Repor a cópia de há três semanas',
                        omissao: true,
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.96, turnos: 2 }] },
                        desfechos: [
                            {
                                texto: 'Três semanas de registos passados à mão. O senhor do cesto dos papéis tornou-se arquivista.',
                                segue: { cena: 'dados', turnos: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Contratar uma empresa especializada',
                        efeitos: { budget: -12000 },
                        desfechos: [
                            {
                                texto: 'Recuperaram tudo e deixaram a rede como devia estar desde o início.',
                                efeitos: { modificadores: [{ tipo: 'ritmo', valor: 1.04, turnos: 4 }] },
                            },
                        ],
                    },
                ],
            },
            dados: {
                texto: 'Uma jornalista quer saber se foram roubados dados de doentes. A resposta honesta é que ainda não se sabe.',
                opcoes: [
                    {
                        rotulo: 'Dizer isso mesmo e avisar os doentes',
                        efeitos: { reputation: -1 },
                        desfechos: [
                            {
                                texto: 'O título foi "Hospital admite". A tutela elogiou a transparência, por escrito.',
                                efeitos: { confianca: 4 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Garantir que está tudo controlado',
                        omissao: true,
                        desfechos: [
                            { peso: 1, texto: 'Ninguém voltou a perguntar.' },
                            {
                                peso: 1,
                                texto: 'Dois dias depois, a lista de consultas apareceu num fórum. Não estava tudo controlado.',
                                efeitos: { reputation: -4, confianca: -3 },
                            },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'falha-energia',
        nome: 'Falha de energia',
        emoji: '🔌',
        cenas: {
            inicio: {
                texto: 'A luz foi abaixo no bairro inteiro. Silêncio, depois os alarmes dos ventiladores, em bateria. O gerador devia arrancar em quinze segundos.',
                opcoes: [
                    {
                        rotulo: 'Confiar no gerador',
                        omissao: true,
                        desfechos: [
                            {
                                peso: (s) => (geradorPorReparar(s) ? 0 : 4),
                                texto: 'Tosse, treme e arranca. A sala de espera bate palmas.',
                                segue: { cena: 'gasoleo', minutos: 90 },
                            },
                            {
                                peso: 1,
                                texto: 'Quinze segundos. Trinta. Um minuto. O gerador não pega.',
                                segue: { cena: 'escuras', minutos: 15 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Mandar já a manutenção ao gerador',
                        efeitos: { budget: -1500 },
                        desfechos: [
                            {
                                peso: (s) => (geradorPorReparar(s) ? 1 : 9),
                                texto: 'O Sr. Fernando deu-lhe um pontapé no sítio certo. Trinta anos de casa servem para isto.',
                                segue: { cena: 'gasoleo', minutos: 90 },
                            },
                            {
                                peso: (s) => (geradorPorReparar(s) ? 2 : 1),
                                texto: 'O Sr. Fernando abana a cabeça: a peça avariada é a que ficou por trocar.',
                                segue: { cena: 'escuras', minutos: 15 },
                            },
                        ],
                    },
                ],
            },
            escuras: {
                texto: 'Sem rede e sem gerador. As baterias dos ventiladores duram quarenta minutos e os telemóveis fazem de candeeiro.',
                opcoes: [
                    {
                        rotulo: 'Alugar um gerador de emergência',
                        efeitos: { budget: -16000 },
                        desfechos: [
                            {
                                texto: 'Veio de uma empresa de festivais, com autocolantes de bandas. Trabalha lindamente.',
                                segue: { cena: 'apuramento', turnos: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Levar os críticos para outro hospital',
                        efeitos: {
                            budget: -4000,
                            modificadores: [
                                { tipo: 'afluencia', valor: 0.75, turnos: 1 },
                                { tipo: 'ritmo', valor: 0.85, turnos: 1 },
                            ],
                        },
                        desfechos: [
                            {
                                texto: 'Quatro ambulâncias em coluna, com escolta. Ninguém morreu no caminho.',
                                efeitos: { reputation: 1 },
                                segue: { cena: 'apuramento', turnos: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Ventilar à mão até a luz voltar',
                        omissao: true,
                        efeitos: {
                            modificadores: [
                                { tipo: 'ritmo', valor: 0.72, turnos: 1 },
                                { tipo: 'fadiga', valor: 1.25, turnos: 1 },
                            ],
                        },
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'Cinquenta minutos a apertar balões, por turnos. A luz voltou e ninguém largou.',
                                efeitos: { moral: 4 },
                                segue: { cena: 'apuramento', turnos: 1 },
                            },
                            {
                                peso: 1,
                                texto: 'Aguentaram, mas um doente ficou com sequelas. A família quer explicações.',
                                efeitos: { reputation: -4 },
                                segue: { cena: 'apuramento', turnos: 1 },
                            },
                        ],
                    },
                ],
            },
            gasoleo: {
                texto: 'O gerador trabalha, mas o depósito está a um quarto. Alguém poupou na última encomenda. A rede elétrica promete luz "nas próximas horas".',
                opcoes: [
                    {
                        rotulo: 'Pedir gasóleo aos bombeiros',
                        desfechos: [
                            { peso: 3, texto: 'Chegaram em meia hora e ainda ficaram para um café.', efeitos: { budget: -1800 } },
                            {
                                peso: 1,
                                texto: 'Os bombeiros também estão às escuras. O depósito secou a dez minutos do fim.',
                                segue: { cena: 'escuras', minutos: 45 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Desligar o que não é crítico',
                        omissao: true,
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.92, turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'Sem ar condicionado, sem elevadores e sem máquina de café. Chegou à justa, com a equipa de mau humor.',
                                efeitos: { moral: -2 },
                            },
                        ],
                    },
                ],
            },
            apuramento: {
                texto: 'A tutela quer saber porque é que um hospital ficou sem gerador. Em cima da secretária está o relatório da manutenção, com a data do último aviso.',
                opcoes: [
                    {
                        rotulo: 'Assumir e comprar um gerador novo',
                        efeitos: { budget: -14000 },
                        desfechos: [
                            {
                                texto: 'O gerador novo chegou numa grua. O Sr. Fernando pôs-lhe nome: Odete.',
                                efeitos: { confianca: 5, reputation: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Mostrar que falta verba há anos',
                        omissao: true,
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'O ofício vinha bem documentado. A tutela paga metade do arranjo.',
                                efeitos: { budget: 5000 },
                            },
                            { peso: 1, texto: 'A tutela respondeu com outro ofício, também bem documentado.', efeitos: { confianca: -4 } },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'rotura-de-agua',
        nome: 'Rotura no teto dos Amarelos',
        emoji: '🚰',
        cenas: {
            inicio: {
                texto: 'Começou por uma gota em cima da maca 7. Agora há um balde, um segundo balde e uma mancha no teto com a forma do Alentejo.',
                opcoes: [
                    {
                        rotulo: 'Fechar a água do piso',
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.93, turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'A gota parou. As torneiras, as sanitas e a máquina de café também.',
                                segue: { cena: 'seco', minutos: 75 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Pedir mais baldes',
                        omissao: true,
                        desfechos: [
                            { peso: 1, texto: 'Oito baldes depois, a gota desistiu.', segue: { cena: 'orcamento', turnos: 1 } },
                            {
                                peso: 2,
                                texto: 'O teto falso cedeu com um suspiro. O Alentejo inteiro está no chão.',
                                segue: { cena: 'inundacao', minutos: 45 },
                            },
                        ],
                    },
                ],
            },
            inundacao: {
                texto: 'Três dedos de água nos Amarelos, doentes em cima das macas e uma auxiliar de galochas que já trazia de casa, "porque isto era uma questão de tempo".',
                opcoes: [
                    {
                        rotulo: 'Mudar os Amarelos para o corredor',
                        omissao: true,
                        efeitos: { modificadores: [{ tipo: 'ritmo', valor: 0.75, sector: 'amarelo', turnos: 2 }] },
                        desfechos: [
                            { texto: 'Atende-se no corredor, com biombos e boa vontade.', segue: { cena: 'orcamento', turnos: 1 } },
                        ],
                    },
                    {
                        rotulo: 'Chamar uma empresa de urgência',
                        efeitos: { budget: -9000 },
                        desfechos: [
                            {
                                texto: 'Bombas, aspiradores e secadores gigantes. Em duas horas a sala está seca.',
                                segue: { cena: 'orcamento', turnos: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Mangas arregaçadas: todos a baldear',
                        efeitos: { modificadores: [{ tipo: 'fadiga', valor: 1.2, turnos: 1 }] },
                        desfechos: [
                            {
                                texto: 'Cirurgiões e auxiliares em fila, balde a balde. Há fotografias, e são boas.',
                                efeitos: { moral: 4, reputation: 1 },
                                segue: { cena: 'orcamento', turnos: 1 },
                            },
                        ],
                    },
                ],
            },
            seco: {
                texto: 'Sem água há mais de uma hora. As casas de banho da sala de espera já têm fama no bairro.',
                opcoes: [
                    {
                        rotulo: 'Comprar garrafões e alugar sanitários',
                        efeitos: { budget: -3000 },
                        desfechos: [
                            {
                                texto: 'Quatro cabines azuis à porta da urgência. Falta só o cartaz do festival.',
                                segue: { cena: 'orcamento', turnos: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Voltar a abrir a água, com cuidado',
                        omissao: true,
                        desfechos: [
                            {
                                peso: 1,
                                texto: 'O canalizador tinha apertado o suficiente. Aguentou.',
                                segue: { cena: 'orcamento', turnos: 1 },
                            },
                            { peso: 1, texto: 'Voltou tudo de uma vez, pelo teto.', segue: { cena: 'inundacao', minutos: 30 } },
                        ],
                    },
                ],
            },
            orcamento: {
                texto: 'O canalizador foi ver a tubagem e voltou calado. É de 1974. Há três orçamentos e um primo de alguém que "faz isso por metade".',
                opcoes: [
                    {
                        rotulo: 'Trocar a tubagem toda',
                        efeitos: { budget: -11000 },
                        desfechos: [
                            {
                                texto: 'Obra limpa e com garantia. Encontraram um jornal de 1974 dentro da parede.',
                                efeitos: { reputation: 2, confianca: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Chamar o primo',
                        efeitos: { budget: -4000 },
                        desfechos: [
                            { peso: 1, texto: 'O primo é ótimo. Porque é que ninguém o chamou antes?', efeitos: { moral: 2 } },
                            {
                                peso: 1,
                                texto: 'O primo ligou a água quente aos autoclismos.',
                                efeitos: { reputation: -2, budget: -3000 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Remendar e rezar',
                        omissao: true,
                        efeitos: { budget: -800 },
                        desfechos: [
                            { peso: 2, texto: 'O remendo aguenta. Ninguém volta a pôr a maca 7 no mesmo sítio.' },
                            {
                                peso: 1,
                                texto: 'Rebentou outra vez à noite, mas em cima do gabinete do diretor.',
                                efeitos: { budget: -3000, moral: 2 },
                            },
                        ],
                    },
                ],
            },
        },
    },
    {
        id: 'bacteria-resistente',
        nome: 'Bactéria resistente no internamento',
        emoji: '🦠',
        cenas: {
            inicio: {
                texto: 'O laboratório ligou, e quando o laboratório liga nunca é para dar os parabéns: dois doentes internados com a mesma bactéria multirresistente.',
                opcoes: [
                    {
                        rotulo: 'Fechar já a ala e testar todos',
                        efeitos: { budget: -3500, modificadores: [{ tipo: 'internamento', valor: 0.8, turnos: 2 }] },
                        desfechos: [
                            { peso: 3, texto: 'Só mais um caso positivo. O surto cabe num quarto.', segue: { cena: 'origem', turnos: 1 } },
                            { peso: 1, texto: 'Seis positivos. Já andava por ali há dias.', segue: { cena: 'surto', minutos: 90 } },
                        ],
                    },
                    {
                        rotulo: 'Isolar os dois doentes',
                        omissao: true,
                        efeitos: { modificadores: [{ tipo: 'internamento', valor: 0.93, turnos: 1 }] },
                        desfechos: [
                            { peso: 1, texto: 'Isolados a tempo. Por agora não há mais casos.', segue: { cena: 'origem', turnos: 1 } },
                            { peso: 1, texto: 'Os dois estavam isolados. A bactéria não.', segue: { cena: 'surto', turnos: 1 } },
                        ],
                    },
                ],
            },
            surto: {
                texto: 'Nove casos em duas enfermarias. As visitas perguntam porque é que toda a gente anda vestida de astronauta.',
                opcoes: [
                    {
                        rotulo: 'Encerrar duas enfermarias',
                        omissao: true,
                        efeitos: { modificadores: [{ tipo: 'internamento', valor: 0.65, turnos: 3 }] },
                        desfechos: [
                            {
                                texto: 'A urgência enche por falta de camas, mas os casos param de subir.',
                                segue: { cena: 'origem', turnos: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Reforçar limpeza e equipas dedicadas',
                        efeitos: { budget: -9000, modificadores: [{ tipo: 'internamento', valor: 0.85, turnos: 2 }] },
                        desfechos: [
                            {
                                texto: 'Uma equipa só para os isolados e desinfeção a cada duas horas. Resulta.',
                                segue: { cena: 'origem', turnos: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Não alarmar ninguém',
                        desfechos: [
                            { peso: 1, texto: 'Os casos desceram sozinhos. Só tu sabes o que não dormiste.' },
                            {
                                peso: 2,
                                texto: 'Quem alarmou foi a televisão, em direto da porta do hospital.',
                                efeitos: { reputation: -6, confianca: -5 },
                                segue: { cena: 'origem', turnos: 1 },
                            },
                        ],
                    },
                ],
            },
            origem: {
                texto: 'A comissão de infeção encontrou a origem: o doseador de gel à entrada da ala está vazio há onze dias. Alguém colou um papel a dizer "não funciona".',
                opcoes: [
                    {
                        rotulo: 'Campanha de higiene das mãos',
                        efeitos: { budget: -2000 },
                        desfechos: [
                            {
                                texto: 'Cartazes, gel em todo o lado e um concurso entre salas. Ganharam os auxiliares, por muito.',
                                efeitos: { reputation: 2, moral: 2 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Procurar o culpado',
                        desfechos: [
                            {
                                texto: 'O processo tem quarenta páginas e conclui que foi o doseador.',
                                efeitos: { moral: -4, confianca: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Encher o doseador',
                        omissao: true,
                        desfechos: [{ texto: 'Onze dias de crise resolvidos com €3 de gel.' }],
                    },
                ],
            },
        },
    },
    {
        id: 'mala-abandonada',
        nome: 'Mala abandonada na sala de espera',
        emoji: '🧳',
        cenas: {
            inicio: {
                texto: 'Uma mala grande, sem dono, debaixo das cadeiras. O segurança encostou o ouvido e jura que faz tiquetaque.',
                opcoes: [
                    {
                        rotulo: 'Chamar a polícia e evacuar a sala',
                        efeitos: {
                            modificadores: [
                                { tipo: 'afluencia', valor: 0.85, turnos: 1 },
                                { tipo: 'ritmo', valor: 0.88, turnos: 1 },
                            ],
                        },
                        desfechos: [
                            {
                                texto: 'Fita, sirenes e um robô com lagartas a entrar pela porta dos Verdes.',
                                segue: { cena: 'robo', minutos: 45 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Perguntar pelo dono no altifalante',
                        desfechos: [
                            {
                                peso: 1,
                                texto: '"É minha!", grita um senhor do fundo. Eram as coisas para o internamento, e um despertador.',
                            },
                            {
                                peso: 1,
                                texto: 'Ninguém responde, mas metade da sala ouviu "mala suspeita".',
                                segue: { cena: 'panico', minutos: 15 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Deixar estar, alguém há de vir',
                        omissao: true,
                        desfechos: [
                            {
                                texto: 'Alguém veio: um rapaz com um telemóvel, a filmar em direto.',
                                segue: { cena: 'panico', minutos: 45 },
                            },
                        ],
                    },
                ],
            },
            panico: {
                texto: 'A sala de espera está a sair toda pela mesma porta. Há quem leve o soro atrás.',
                opcoes: [
                    {
                        rotulo: 'Ir lá falar às pessoas',
                        desfechos: [
                            {
                                peso: 2,
                                texto: 'Subiste a uma cadeira e explicaste tudo com calma. Funcionou.',
                                efeitos: { reputation: 2 },
                                segue: { cena: 'robo', minutos: 30 },
                            },
                            {
                                peso: 1,
                                texto: 'A cadeira cedeu. O vídeo já tem duzentas mil visualizações.',
                                efeitos: { reputation: -1, moral: 3 },
                                segue: { cena: 'robo', minutos: 30 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Deixar sair e chamar a polícia',
                        omissao: true,
                        efeitos: { reputation: -2, modificadores: [{ tipo: 'afluencia', valor: 0.8, turnos: 1 }] },
                        desfechos: [
                            { texto: 'A sala ficou vazia. É a primeira vez desde a inauguração.', segue: { cena: 'robo', minutos: 30 } },
                        ],
                    },
                ],
            },
            robo: {
                texto: 'O robô abriu a mala: seis chouriços, dois queijos da serra e um relógio de cuco. O tiquetaque está explicado. Aparece a dona, de bata, vinda da casa de banho: era para a equipa que lhe salvou o marido.',
                opcoes: [
                    {
                        rotulo: 'Organizar um lanche com a dona da mala',
                        efeitos: { budget: -300 },
                        desfechos: [
                            {
                                texto: 'Lanche na sala de pessoal, com a polícia incluída. O cuco ficou no gabinete do diretor.',
                                efeitos: { moral: 5, reputation: 1 },
                            },
                        ],
                    },
                    {
                        rotulo: 'Agradecer e fazer um regulamento sobre malas',
                        omissao: true,
                        desfechos: [
                            { texto: 'O regulamento tem doze artigos. Os chouriços desapareceram como prova.', efeitos: { confianca: 2 } },
                        ],
                    },
                ],
            },
        },
    },
];
