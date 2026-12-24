// --- DESAFIO DO DIA (motor, sem DOM): o mesmo turno para toda a gente, sem servidor ---
// A data do jogador escolhe o hospital, o tema (data/desafio-dia.js) e a semente; por isso, com as mesmas decisões, dois
// jogadores têm o mesmo resultado. Corre como um cenário de um turno (id 'dia'), sem ocupar espaço de gravação.
// O resultado fica no browser (localStorage) e partilha-se em texto.

function dataLocalISO(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Dias desde 1970 da data AAAA-MM-DD, sem fusos horários
function numeroDoDia(data) {
    const [a, m, d] = data.split('-').map(Number);
    return Math.round(Date.UTC(a, m - 1, d) / 86400000);
}

// Tudo o que define o desafio de uma data, no formato dos cenários
function desafioDoDia(data) {
    const dia = numeroDoDia(data);
    const tema = TEMAS_DIA[(((dia * DESAFIO_DIA.passoTema) % TEMAS_DIA.length) + TEMAS_DIA.length) % TEMAS_DIA.length];
    return {
        orcamento: DESAFIO_DIA.orcamento,
        ...tema,
        modificadores: [{ tipo: 'afluencia', valor: DESAFIO_DIA.pressao }, ...tema.modificadores],
        tema: tema.nome,
        nome: `Desafio do dia: ${tema.nome}`,
        numero: dia - numeroDoDia(DESAFIO_DIA.primeiro) + 1,
        data,
        turnos: 1,
        semente: Number(data.replaceAll('-', '')),
        hospital:
            HOSPITAIS_SNS[(((dia * DESAFIO_DIA.passoHospital) % HOSPITAIS_SNS.length) + HOSPITAIS_SNS.length) % HOSPITAIS_SNS.length].id,
    };
}

function desafioDiaAberto() {
    return state.cenario?.id === 'dia';
}

// Prepara o state (acabado de limpar) para o desafio da data. O cenário trata da semente e dos modificadores.
function prepararDesafioDoDia(data) {
    const c = desafioDoDia(data);
    definirSemente(c.semente); // antes de montar a liga: também tem sorteios
    escolherHospital(c.hospital);
    state.budget = c.orcamento;
    state.turnCount = c.noite ? 1 : 0; // os turnos ímpares são de noite
    state.tarefeirosAuto = false; // senão tapavam sozinhos os buracos da escala, que são metade do desafio
    state.reputation = DESAFIO_DIA.reputacao;
    for (const p of state.staff) p.stress = DESAFIO_DIA.fadiga;
    for (const [sala, n] of Object.entries(DESAFIO_DIA.salas)) state.rooms[sala].current = n;
    Object.assign(state.flow, DESAFIO_DIA.fila);
    iniciarCenario('dia', data);
    return c;
}

// Resultado a guardar e a partilhar, a partir do relatório do turno
function resultadoDoDia(r) {
    const i = r.indicadores;
    return {
        pontos: r.cenario.pontuacao.total,
        metas: METAS_DIA.map((m) => m.cumprida(i)),
        altas: i.altas + i.internados,
        mortes: i.criticosPerdidos,
        saldo: Math.round(i.saldo),
    };
}

function lerDesafiosDoDia() {
    try {
        return JSON.parse(localStorage.getItem('sns_desafio_dia')) || {};
    } catch (e) {
        return {};
    }
}

// A primeira tentativa do dia é a que conta; as seguintes são treino e só mudam o melhor treino.
// Devolve { oficial, treino, melhorTreino, sequencia }.
function registarDesafioDoDia(data, resultado) {
    const todos = lerDesafiosDoDia();
    const treino = !!todos[data];
    if (treino) todos[data].melhorTreino = Math.max(todos[data].melhorTreino || 0, resultado.pontos);
    else todos[data] = { ...resultado, melhorTreino: null };
    const datas = Object.keys(todos).sort().slice(-DESAFIO_DIA.maxGuardados);
    const guardar = Object.fromEntries(datas.map((d) => [d, todos[d]]));
    try {
        localStorage.setItem('sns_desafio_dia', JSON.stringify(guardar));
    } catch (e) {}
    return { oficial: todos[data], treino, melhorTreino: todos[data].melhorTreino, sequencia: sequenciaDoDia(data, guardar) };
}

// Dias seguidos com o desafio feito, a contar da data para trás. Se o de hoje ainda falta, conta a partir de ontem.
function sequenciaDoDia(data, todos = lerDesafiosDoDia()) {
    const dias = new Set(Object.keys(todos).map(numeroDoDia));
    let d = numeroDoDia(data);
    if (!dias.has(d)) d--;
    let n = 0;
    while (dias.has(d - n)) n++;
    return n;
}

// Texto para partilhar: não revela decisões, só o resultado
function textoPartilhaDoDia(data, resultado, sequencia) {
    const c = desafioDoDia(data);
    const [, mes, dia] = data.split('-');
    const saldo = `${resultado.saldo < 0 ? '−' : '+'}€${Math.abs(resultado.saldo).toLocaleString('pt-PT')}`;
    return [
        `🏥 SNS Manager · Desafio n.º ${c.numero} (${dia}/${mes})`,
        `${c.emoji} ${c.tema}`,
        `${resultado.metas.map((m) => (m ? '🟩' : '🟥')).join('')} ${resultado.pontos} pontos`,
        `${resultado.altas} tratados · ${resultado.mortes} ${resultado.mortes === 1 ? 'morte' : 'mortes'} · ${saldo}`,
        ...(sequencia > 1 ? [`🔥 ${sequencia} dias seguidos`] : []),
        DESAFIO_DIA.link,
    ].join('\n');
}
