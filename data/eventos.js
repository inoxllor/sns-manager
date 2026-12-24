// Dados: eventos aleatórios que podem acontecer em cada passo de 15 minutos.
// São testados por ordem; cada um tem a sua probabilidade e só acontece um por passo.
// aplicar(state) altera o estado; texto e tipo vão para a consola
// (tipo: 'alert', 'warn' ou 'success').

const EVENTOS = [
    {
        id: 'acidente-multiplo',
        externo: true, // não depende do diretor (js/desafios.js)
        probabilidade: 0.04,
        texto: '🚨 Acidente Rodoviário Múltiplo! Entrada súbita de 4 doentes críticos.',
        tipo: 'alert',
        aplicar(s) {
            s.rooms.reanima.current = Math.min(s.rooms.reanima.max, s.rooms.reanima.current + 2);
            s.rooms.laranja.current = Math.min(s.rooms.laranja.max, s.rooms.laranja.current + 2);
            s.turno.entradas.reanima += 2;
            s.turno.entradas.laranja += 2;
        },
    },
    {
        id: 'inspecao-igas',
        probabilidade: 0.02,
        texto: '🔍 Inspeção operacional da IGAS: avaliação positiva ao serviço de urgência.',
        tipo: 'success',
        aplicar(s) {
            s.reputation = Math.min(100, s.reputation + 2);
            const pedidos = [...s.mcdt.fila, ...s.mcdt.emCurso];
            const atrasados = pedidos.filter((pedido) => pedido.alertaAtraso).length;
            logConsole(
                `📋 Auditoria operacional: ${pedidos.length} pedido(s) MCDT pendente(s), ${atrasados} com atraso; stock da farmácia ${Math.round(s.upgrades.pharmaStock)}%.`,
                'info',
            );
        },
    },
];
