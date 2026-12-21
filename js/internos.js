// --- INTERNATO MÉDICO (sem DOM): as camadas jovens do hospital ---
// Em cada concurso (INTERNATO em js/config.js) chegam internos de especialidade. Aceitá-los custa pouco; começam
// fracos, evoluem ao dobro da velocidade e precisam de um especialista no sector. Gerados pelo hash do id
// (não gastam aleatorio(), para não mudar a sequência do jogo).

function internatoVazio() {
    return { vagas: [], proximoConcurso: 0, seq: 100000 };
}

function deHash(semente, [min, max]) {
    return min + (hashInteiro(semente) % (max - min + 1));
}
function gerarInterno(id) {
    const g = GERADOR_CANDIDATOS;
    const i = INTERNATO;
    const feminino = hashInteiro(id * 3) % 2 === 0;
    const nomes = feminino ? g.nomesF : g.nomesM;
    const nome = `${nomes[hashInteiro(id * 5) % nomes.length]} ${g.apelidos[hashInteiro(id * 7) % g.apelidos.length]}`;
    const atributos = {};
    ATRIBUTOS.lista.forEach((a, k) => {
        atributos[a] = limitarAtributo(i.atributoBase + (hashInteiro(id * 17 + k) % 5) - 2);
    });
    const soma = Object.values(atributos).reduce((t, v) => t + v, 0);
    return {
        id,
        name: `${feminino ? 'Dra.' : 'Dr.'} ${nome}`,
        role: 'medico',
        spec: i.specs[hashInteiro(id * 11) % i.specs.length],
        exp: deHash(id * 13, i.exp),
        salary: Math.round(deHash(id * 19, i.salario) / 5) * 5,
        avatarIdx: hashInteiro(id * 23) % NUM_AVATARES,
        perks: [],
        atributos,
        potencial: soma + deHash(id * 29, i.margemPotencial),
        progresso: 0,
        interno: true,
    };
}

// Fecho do turno: abre um concurso novo quando chega a altura (as vagas antigas não aceites perdem-se).
// Devolve o número de internos novos (0 se não houve concurso).
function processarInternato() {
    if (!sistemaDesbloqueado('internato')) return 0;
    const t = state.internato;
    if (state.turnCount < t.proximoConcurso) return 0;
    // Ids próprios (a partir de 100 000), para não mexer nos ids nem nos atributos dos candidatos do mercado
    if (typeof t.seq !== 'number') t.seq = 100000;
    t.vagas = Array.from({ length: INTERNATO.vagasPorConcurso }, () => gerarInterno(t.seq++));
    t.proximoConcurso = state.turnCount + INTERNATO.intervaloConcurso;
    logConsole(`🎓 Concurso de internato: ${t.vagas.length} interno(s) à espera de colocação.`, 'success');
    return t.vagas.length;
}

// Aceita um interno da lista do concurso: entra na equipa sem sector, com o internato a contar
function aceitarInterno(id) {
    if (!sistemaDesbloqueado('internato')) return { ok: false, motivo: 'bloqueado' };
    const t = state.internato;
    const idx = t.vagas.findIndex((v) => v.id === id);
    if (idx < 0) return { ok: false, motivo: 'indisponivel' };
    if (state.budget < INTERNATO.custoIntegracao) return { ok: false, motivo: 'orcamento_insuficiente' };
    const [interno] = t.vagas.splice(idx, 1);
    state.budget -= INTERNATO.custoIntegracao;
    const p = {
        ...interno,
        fatigue: 0,
        assignedSector: null,
        escala: 'servico',
        semana: null,
        horasRecentes: [],
        contratoAte: null,
        internatoAte: state.turnCount + INTERNATO.semanas * ESCALA.janela,
    };
    garantirMoral(p);
    p.moral = 80; // começam entusiasmados
    state.staff.push(p);
    return { ok: true, profissional: p };
}

// Rendimento de um interno: precisa de um especialista (médico que não é interno) no mesmo sector nessa hora
function fatorTutoria(p, sectorId) {
    if (!p.interno) return 1;
    const tutor = pessoalDoSector(sectorId).some((s) => s.role === 'medico' && !s.interno && s.id !== p.id);
    return tutor ? 1 : INTERNATO.semTutor;
}

// Fecho do turno: quem acaba o internato passa a especialista (salário de mercado) ou, desmotivado, vai embora
function concluirInternatos() {
    const r = { especialistas: [], saidas: [] };
    state.staff.slice().forEach((p) => {
        if (!p.interno || state.turnCount < p.internatoAte) return;
        if (moralDe(p) >= NEGOCIACAO.renovacaoMoral) {
            p.interno = false;
            delete p.internatoAte;
            p.salary = Math.max(p.salary, valorMercado(p));
            mudarMoral(p, 10);
            r.especialistas.push(p.name);
            logConsole(`🎓 ${p.name} concluiu o internato e fica como especialista (€${p.salary}/turno).`, 'success');
        } else {
            saidaProfissional(p);
            r.saidas.push(p.name);
            logConsole(`🚪 ${p.name} concluiu o internato e foi trabalhar para outro hospital.`, 'alert');
        }
    });
    return r;
}
