// --- OLHEIROS, NEGOCIAÇÃO E CONTRATOS (sem DOM) ---
// Os candidatos mostram os atributos com um intervalo até um recrutador os observar (OLHEIROS em config).
// O salário e a duração do contrato negoceiam-se (NEGOCIACAO); outras ULS da liga disputam os melhores.

// Intervalo [mín, máx] em que o jogador vê um atributo de um candidato (exato se observado)
function intervaloAtributo(c, nome) {
    const v = atributo(c, nome);
    if (c.observado) return [v, v];
    const [a, b] = OLHEIROS.incerteza;
    const i = ATRIBUTOS.lista.indexOf(nome);
    const largura = a + (hashInteiro((c.id || 0) * 13 + i) % (b - a + 1));
    const desvio = (hashInteiro((c.id || 0) * 29 + i) % (2 * largura + 1)) - largura; // onde está o valor no intervalo
    const centro = v - Math.round(desvio / 2);
    return [limitarAtributo(centro - largura), limitarAtributo(centro + largura)];
}
function observarCandidato(id) {
    if (!sistemaDesbloqueado('olheiros')) return { ok: false, motivo: 'bloqueado' };
    const c = state.market.find((m) => m.id === id);
    if (!c) return { ok: false, motivo: 'candidato_indisponivel' };
    if (c.observado) return { ok: false, motivo: 'ja_observado' };
    if (state.budget < OLHEIROS.custo) return { ok: false, motivo: 'orcamento_insuficiente' };
    state.budget -= OLHEIROS.custo;
    c.observado = true;
    return { ok: true, custo: OLHEIROS.custo };
}

// ULS rivais (da liga) interessadas num candidato: mais para os melhores, tiradas do hash do id
function rivaisInteressados(c) {
    const rivais = (state.league || []).filter((h) => !h.isPlayer);
    if (!rivais.length) return [];
    const nota = notaGlobal(c);
    const n = Math.min(NEGOCIACAO.rivaisMax, Math.max(0, Math.floor((nota - 10 + (hashInteiro((c.id || 0) * 7 + 1) % 4)) / 3)));
    const ini = hashInteiro((c.id || 0) * 11) % rivais.length;
    return Array.from({ length: n }, (_, k) => rivais[(ini + k) % rivais.length].name);
}

// Salário que o candidato pede para um tipo de contrato
function salarioPedidoContrato(c, contrato) {
    const t = NEGOCIACAO.contratos[contrato] || NEGOCIACAO.contratos.efetivo;
    return Math.round((c.salary * (1 + t.ajuste)) / 5) * 5;
}
// Probabilidade de aceitar uma proposta { salario, contrato } (0 a 1)
function probabilidadeAceitar(c, proposta) {
    const pedido = salarioPedidoContrato(c, proposta.contrato);
    if (proposta.salario >= pedido) return 1;
    const tolerancia = Math.max(
        0.02,
        NEGOCIACAO.tolerancia -
            rivaisInteressados(c).length * NEGOCIACAO.porRival +
            (state.reputation - 80) * NEGOCIACAO.reputacao -
            (c.rejeicoes || 0) * 0.03,
    );
    const desconto = (pedido - proposta.salario) / pedido;
    return Math.max(0, Math.min(1, 1 - desconto / tolerancia));
}

// Propõe um contrato. Aceite: contrata com esse salário e duração. Recusado: o candidato fica mais exigente
// e à rejeicoesMax-ésima desiste. Devolve { ok, aceite, motivo?, profissional?, custo? }.
function negociarContratacao(id, proposta) {
    const c = state.market.find((m) => m.id === id);
    if (!c) return { ok: false, motivo: 'candidato_indisponivel' };
    if (!NEGOCIACAO.contratos[proposta.contrato] || !(proposta.salario > 0)) return { ok: false, motivo: 'proposta_invalida' };
    const custo = calcularCustoRecrutamento({ ...c, salary: proposta.salario });
    if (custo === null) return { ok: false, motivo: 'dados_invalidos' };
    if (state.budget < custo) return { ok: false, motivo: 'orcamento_insuficiente', custo };
    const prob = probabilidadeAceitar(c, proposta);
    const aceite = prob >= 1 || (prob > 0 && aleatorio() < prob);
    if (!aceite) {
        c.rejeicoes = (c.rejeicoes || 0) + 1;
        if (c.rejeicoes > NEGOCIACAO.rejeicoesMax) {
            state.market = state.market.filter((m) => m.id !== id);
            return { ok: true, aceite: false, desistiu: true };
        }
        return { ok: true, aceite: false };
    }
    const r = contratarDoMercado(id, { salario: proposta.salario, contrato: proposta.contrato });
    return { ...r, aceite: r.ok };
}

// Turnos até ao fim do contrato (null = sem termo)
function turnosAteFimContrato(p) {
    return typeof p.contratoAte === 'number' ? p.contratoAte - state.turnCount : null;
}

// Fecho do turno: contratos a termo que acabam renovam (moral suficiente, ao valor de mercado) ou a pessoa sai.
// Devolve { renovados: [nomes], saidas: [nomes] }.
function processarContratos() {
    const r = { renovados: [], saidas: [] };
    state.staff.slice().forEach((p) => {
        const falta = turnosAteFimContrato(p);
        if (falta === null || p.tarefeiro) return;
        if (falta === NEGOCIACAO.avisoTurnos) logConsole(`📄 O contrato de ${p.name} acaba daqui a uma semana.`, 'warn');
        if (falta > 0) return;
        if (moralDe(p) >= NEGOCIACAO.renovacaoMoral) {
            p.salary = Math.max(p.salary, valorMercado(p));
            p.contratoAte = state.turnCount + NEGOCIACAO.contratos.medio.semanas * ESCALA.janela;
            r.renovados.push(p.name);
            logConsole(`📄 ${p.name} renovou o contrato por 12 semanas (€${p.salary}/turno).`, 'success');
        } else {
            saidaProfissional(p);
            r.saidas.push(p.name);
            logConsole(`🚪 ${p.name} não quis renovar o contrato e saiu.`, 'alert');
        }
    });
    return r;
}
