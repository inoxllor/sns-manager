// --- MENU: OS TRÊS ESPAÇOS DE GRAVAÇÃO (dados e chaves em js/persistencia.js) ---
let aEscolherEspaco = false; // "Começar novo jogo" com os três ocupados: falta dizer qual se substitui

function jogoEmCurso() {
    return !document.getElementById('btn-voltar-jogo').hidden;
}

function atualizarMenuGravacoes() {
    const espacos = ESPACOS_GRAVACAO.map((n) => ({ n, jogo: lerEspaco(n) }));
    const recente = espacoMaisRecente();
    const aMeio = jogoEmCurso();
    renderizarDesafioDoDia(); // js/desafio-dia-ui.js

    // Botão principal: continuar o último jogo gravado. A meio de um jogo, o principal é voltar a ele.
    const continuar = document.getElementById('btn-load-game');
    const novo = document.getElementById('btn-novo-jogo');
    continuar.hidden = recente === null || aMeio;
    if (recente !== null) continuar.textContent = `Continuar: ${tituloGravacao(lerEspaco(recente))}`;
    novo.className = continuar.hidden && !aMeio ? 'btn-success' : 'btn-secondary';

    const seccao = document.getElementById('menu-gravacoes');
    seccao.hidden = !aMeio && espacos.every(({ jogo }) => !jogo);
    document.getElementById('gravacoes-aviso').textContent = aEscolherEspaco
        ? 'Os três espaços estão ocupados. Escolhe o que o novo jogo vai substituir.'
        : '';
    document.getElementById('gravacoes-lista').replaceChildren(...espacos.map(({ n, jogo }) => criarLinhaGravacao(n, jogo, aMeio)));
}

function tituloGravacao(jogo) {
    return jogo.danificado ? 'gravação danificada' : `${jogo.hospitalName || 'Hospital'}, turno ${(jogo.turnCount || 0) + 1}`;
}

function criarLinhaGravacao(n, jogo, aMeio) {
    const li = document.createElement('li');
    li.className = 'gravacao';
    li.dataset.espaco = n;
    const info = document.createElement('div');
    const titulo = document.createElement('strong');
    const detalhe = document.createElement('small');
    titulo.textContent = `${n}. ${jogo ? tituloGravacao(jogo) : 'Vazio'}`;
    if (jogo && !jogo.danificado) {
        const quando = jogo.gravadoEm
            ? new Date(jogo.gravadoEm).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
            : null;
        detalhe.textContent = [jogo.directorName, `€${Math.round(jogo.budget).toLocaleString('pt-PT')}`, quando]
            .filter(Boolean)
            .join(' · ');
    }
    if (aMeio && n === espacoAtivo) detalhe.textContent = ['em uso', detalhe.textContent].filter(Boolean).join(' · ');
    info.append(titulo, detalhe);

    const botoes = document.createElement('div');
    botoes.className = 'gravacao-botoes';
    const botao = (texto, acao, confirmar = null) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-secondary btn-mini';
        b.textContent = texto;
        b.setAttribute('aria-label', `${texto}: espaço ${n}`);
        b.onclick = () => {
            // O que apaga uma gravação pede um segundo toque no mesmo botão
            if (confirmar && b.textContent !== confirmar) {
                b.textContent = confirmar;
                b.setAttribute('aria-label', `${confirmar} Espaço ${n}`);
                b.classList.replace('btn-secondary', 'btn-danger');
                return;
            }
            acao();
        };
        if (confirmar)
            b.onblur = () => {
                b.textContent = texto;
                b.setAttribute('aria-label', `${texto}: espaço ${n}`);
                b.classList.replace('btn-danger', 'btn-secondary');
            };
        botoes.append(b);
    };
    if (aEscolherEspaco) botao('Substituir', () => iniciarNovoJogo(n), 'Substituir mesmo?');
    else {
        if (jogo && !jogo.danificado) botao('Carregar', () => carregarJogoSalvo(n));
        if (aMeio && espacoAtivo) botao('Guardar aqui', () => guardarNoEspaco(n), jogo && n !== espacoAtivo ? 'Substituir mesmo?' : null);
        if (jogo) botao('Apagar', () => apagarDoMenu(n), 'Apagar mesmo?');
    }
    li.append(info, botoes);
    return li;
}

// O jogo passa a viver no espaço escolhido; o anterior fica como estava
function guardarNoEspaco(n) {
    const anterior = espacoAtivo;
    espacoAtivo = n;
    if (!salvarJogo()) espacoAtivo = anterior;
    atualizarMenuGravacoes();
    document.getElementById('btn-voltar-jogo').focus();
}

function apagarDoMenu(n) {
    apagarEspaco(n);
    atualizarMenuGravacoes();
    document.querySelector('.menu-acoes button:not([hidden])').focus();
}

// Devolve o espaço para um jogo novo, ou null se os três estão ocupados (o menu pergunta qual se substitui)
function pedirEspacoParaNovoJogo() {
    const vazio = ESPACOS_GRAVACAO.find((n) => !lerEspaco(n));
    if (vazio) return vazio;
    aEscolherEspaco = true;
    atualizarMenuGravacoes();
    document.getElementById('menu-gravacoes').scrollIntoView({ block: 'nearest' });
    document.querySelector('#gravacoes-lista button').focus();
    return null;
}
