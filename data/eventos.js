// Dados: eventos aleatórios que podem acontecer em cada passo de 15 minutos.
// São testados por ordem; cada um tem a sua probabilidade e só acontece um por passo.
// aplicar(state) altera o estado; texto e tipo vão para a consola
// (tipo: 'alert', 'warn' ou 'success').

const EVENTOS = [
    {
        id: 'acidente-multiplo',
        probabilidade: 0.04,
        texto: '🚨 Acidente Rodoviário Múltiplo! Entrada súbita de 4 doentes críticos.',
        tipo: 'alert',
        aplicar(s) {
            s.rooms.reanima.current = Math.min(s.rooms.reanima.max, s.rooms.reanima.current + 2);
            s.rooms.laranja.current = Math.min(s.rooms.laranja.max, s.rooms.laranja.current + 2);
        },
    },
    {
        id: 'inspecao-igas',
        probabilidade: 0.02,
        texto: '🔍 Inspeção da IGAS realizada ao serviço de urgência. Avaliação positiva!',
        tipo: 'success',
        aplicar(s) {
            s.reputation = Math.min(100, s.reputation + 2);
        },
    },
    {
        id: 'pico-afluencia',
        probabilidade: 0.004,
        texto: '🚑 Pico súbito de afluência: chegam mais 3 doentes à admissão.',
        tipo: 'warn',
        aplicar(s) {
            s.flow.admissao += 3;
            s.turno.chegadas += 3;
        },
    },
    {
        id: 'interrupcao-mcdt',
        probabilidade: 0.002,
        texto: '🔬 Interrupção técnica no MCDT: os exames em processamento sofrem um passo adicional de espera.',
        tipo: 'warn',
        aplicar(s) {
            s.mcdt.emCurso.forEach((pedido) => {
                pedido.passosRestantes++;
            });
        },
    },
    {
        id: 'reforco-farmacia',
        probabilidade: 0.002,
        texto: '💊 Reforço extraordinário de medicamentos: a farmácia recebe 10 pontos de stock.',
        tipo: 'success',
        aplicar(s) {
            s.upgrades.pharmaStock = Math.min(100, s.upgrades.pharmaStock + 10);
        },
    },
];
