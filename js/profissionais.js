// --- PROFISSIONAIS: atributos (1 a 20), evolução com a experiência e formação (sem DOM) ---
// Os números estão em ATRIBUTOS e FORMACAO (js/config.js). Tarefeiros e quem não tem atributos
// rende como a referência (efeito neutro).

// Hash inteiro simples e estável (não gasta números de aleatorio(), para não mudar a sequência do jogo)
function hashInteiro(n) {
    let h = (Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) >>> 0) ^ 0x27d4eb2f;
    h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 13)) >>> 0;
}
function limitarAtributo(v) {
    return Math.max(ATRIBUTOS.min, Math.min(ATRIBUTOS.max, Math.round(v)));
}
// Atributos de quem não os tem (candidatos gerados, jogos antigos): experiência + perfil do papel + hash do id
function gerarAtributos(p) {
    const base = ATRIBUTOS.referencia + ((p.exp ?? ATRIBUTOS.expReferencia) - ATRIBUTOS.expReferencia) / 10;
    const perfil = ATRIBUTOS.perfilPapel[p.role] || {};
    const atributos = {};
    ATRIBUTOS.lista.forEach((nome, i) => {
        const variacao = (hashInteiro((p.id || 0) * 31 + i * 7) % 7) - 3;
        atributos[nome] = limitarAtributo(base + (perfil[nome] || 0) + variacao);
    });
    const [min, max] = ATRIBUTOS.margemPotencial;
    const margem = min + (hashInteiro((p.id || 0) * 131 + 5) % (max - min + 1));
    return { atributos, potencial: somaAtributos({ atributos }) + margem };
}
// Dá atributos, potencial e progresso a quem ainda não os tem. Devolve o próprio profissional.
function garantirAtributos(p) {
    if (!p || p.tarefeiro) return p;
    if (!p.atributos) {
        const g = gerarAtributos(p);
        p.atributos = g.atributos;
        if (typeof p.potencial !== 'number') p.potencial = g.potencial;
    }
    if (typeof p.potencial !== 'number') p.potencial = somaAtributos(p) + ATRIBUTOS.margemPotencial[0];
    if (typeof p.progresso !== 'number') p.progresso = 0;
    return p;
}

function atributo(p, nome) {
    const v = p?.atributos?.[nome];
    return typeof v === 'number' ? v : ATRIBUTOS.referencia;
}
function somaAtributos(p) {
    return ATRIBUTOS.lista.reduce((t, nome) => t + atributo(p, nome), 0);
}
// Média dos 4 atributos, arredondada (a "nota" do profissional na ficha e no mercado)
function notaGlobal(p) {
    return Math.round(somaAtributos(p) / ATRIBUTOS.lista.length);
}
// Multiplicador de um atributo: 1 na referência, ± peso por ponto
function fatorAtributo(p, nome) {
    return 1 + (atributo(p, nome) - ATRIBUTOS.referencia) * ATRIBUTOS.peso[nome];
}
// Fadiga ganha em serviço: a resistência reduz (ou aumenta) a fadiga de cada passo
function fatorResistencia(p) {
    return Math.max(0.3, 1 - (atributo(p, 'resistencia') - ATRIBUTOS.referencia) * ATRIBUTOS.peso.resistencia);
}
// Trabalho em equipa: com duas ou mais pessoas no sector, a média puxa o ritmo de todos
function fatorEquipaSector(equipa) {
    if (!equipa || equipa.length < 2) return 1;
    const media = equipa.reduce((t, p) => t + atributo(p, 'equipa'), 0) / equipa.length;
    return 1 + (media - ATRIBUTOS.referencia) * ATRIBUTOS.peso.equipa;
}

// Atributo que a experiência melhora a seguir: o mais baixo; no empate, o que mais conta para o papel
function atributoAMelhorar(p) {
    const perfil = ATRIBUTOS.perfilPapel[p.role] || {};
    return [...ATRIBUTOS.lista]
        .filter((nome) => atributo(p, nome) < ATRIBUTOS.max)
        .sort((a, b) => atributo(p, a) - atributo(p, b) || (perfil[b] || 0) - (perfil[a] || 0))[0];
}
// Fecho do turno (antes de fecharEscalaDoTurno pôr as horas a zero): as horas de serviço dão progresso;
// a cada ATRIBUTOS.horasPorPonto o profissional ganha um ponto, até ao potencial, e experiência.
// Devolve a lista de melhorias [{ id, nome, atributo, valor }].
function evoluirProfissionais() {
    const melhorias = [];
    state.staff.forEach((p) => {
        const h = p.horasTrabalhadas || 0;
        if (p.tarefeiro || h <= 0) return;
        garantirAtributos(p);
        p.progresso += h * (p.interno ? INTERNATO.fatorProgresso : 1); // internos aprendem mais depressa
        while (p.progresso >= ATRIBUTOS.horasPorPonto) {
            p.progresso -= ATRIBUTOS.horasPorPonto;
            p.exp = Math.min(100, p.exp + (p.interno ? INTERNATO.expPorPonto : ATRIBUTOS.expPorPonto));
            const nome = somaAtributos(p) < p.potencial ? atributoAMelhorar(p) : null;
            if (!nome) continue;
            p.atributos[nome]++;
            melhorias.push({ id: p.id, nome: p.name, atributo: nome, valor: p.atributos[nome] });
            mudarMoral(p, MORAL.efeitos.evolucao);
            logConsole(`📈 ${p.name} melhorou ${ATRIBUTOS.nomes[nome]} para ${p.atributos[nome]}.`, 'success');
        }
    });
    return melhorias;
}

// --- FORMAÇÃO (decisão do jogador) ---
function custoFormacao(p, nome) {
    const custo = FORMACAO.custoBase + atributo(p, nome) * FORMACAO.custoPorPonto;
    return p.interno ? Math.round(custo * INTERNATO.custoFormacao) : custo;
}
// Turnos que faltam para poder voltar a formar este profissional (0 = pode já)
function turnosAteFormacao(p) {
    if (typeof p.ultimaFormacao !== 'number') return 0;
    return Math.max(0, p.ultimaFormacao + FORMACAO.intervaloTurnos - state.turnCount);
}
// Paga uma formação: +1 no atributo escolhido, mesmo acima do potencial. Devolve { ok, motivo?, custo? }.
function formarProfissional(staffId, nome) {
    const p = state.staff.find((s) => s.id === staffId);
    if (!p || p.tarefeiro) return { ok: false, motivo: 'invalido' };
    if (!ATRIBUTOS.lista.includes(nome)) return { ok: false, motivo: 'atributo' };
    garantirAtributos(p);
    if (p.atributos[nome] >= ATRIBUTOS.max) return { ok: false, motivo: 'maximo' };
    if (turnosAteFormacao(p) > 0) return { ok: false, motivo: 'recente' };
    const custo = custoFormacao(p, nome);
    if (state.budget < custo) return { ok: false, motivo: 'orcamento', custo };
    state.budget -= custo;
    p.atributos[nome]++;
    if (somaAtributos(p) > p.potencial) p.potencial = somaAtributos(p);
    p.ultimaFormacao = state.turnCount;
    mudarMoral(p, MORAL.efeitos.formacao);
    logConsole(`🎓 ${p.name} fez formação: ${ATRIBUTOS.nomes[nome]} ${p.atributos[nome]} (€${custo}).`, 'success');
    return { ok: true, custo };
}
