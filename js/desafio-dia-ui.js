// --- DESAFIO DO DIA (interface): cartão no menu, bloco no relatório e partilha. Motor em js/desafio-dia.js ---

function renderizarDesafioDoDia() {
    const el = document.getElementById('desafio-dia');
    if (!el) return;
    const hoje = dataLocalISO();
    const c = desafioDoDia(hoje);
    const feito = lerDesafiosDoDia()[hoje];
    const seq = sequenciaDoDia(hoje);
    const [, mes, dia] = hoje.split('-');
    el.innerHTML = `
        <h2 class="menu-rotulo" id="desafio-dia-titulo">Desafio do dia · n.º ${c.numero} · ${dia}/${mes}</h2>
        <p class="desafio-dia-tema"><span aria-hidden="true">${c.emoji}</span> <strong>${c.tema}</strong></p>
        <p>${c.desc}</p>
        <p class="desafio-dia-nota">${hospitalPorId(c.hospital).nome} · um turno ${c.noite ? 'de noite' : 'de dia'} · ${euros(c.orcamento)}. Herdas a urgência cheia e os tarefeiros não entram sozinhos. Igual para toda a gente.</p>
        ${feito ? `<p class="desafio-dia-feito">${htmlMetas(feito)} <strong>${feito.pontos} pontos</strong>${feito.melhorTreino ? ` · melhor treino: ${feito.melhorTreino}` : ''}</p>` : ''}
        ${seq > 1 || (seq === 1 && !feito) ? `<p class="desafio-dia-nota">🔥 ${plural(seq, 'dia seguido', 'dias seguidos')}${feito ? '' : ': joga hoje para não perder a sequência'}.</p>` : ''}
        <div class="desafio-dia-botoes">
            <button type="button" class="btn-secondary" onclick="iniciarDesafioDoDia()">${feito ? 'Treinar outra vez' : 'Jogar o desafio'}</button>
            ${feito ? `<button type="button" class="btn-secondary" onclick="partilharDesafio('${hoje}')">Partilhar resultado</button>` : ''}
        </div>`;
}

function htmlMetas(resultado) {
    const cumpridas = resultado.metas.filter(Boolean).length;
    return `<span role="img" aria-label="${cumpridas} de ${resultado.metas.length} metas cumpridas">${resultado.metas.map((m) => (m ? '🟩' : '🟥')).join('')}</span>`;
}

// O jogo que estava aberto fica gravado no espaço dele; o desafio não se grava
function iniciarDesafioDoDia() {
    if (jogoEmCurso() && espacoAtivo && !salvarJogo(true)) return;
    recomecarDoZero();
    espacoAtivo = null;
    aEscolherEspaco = false;
    state.directorName = document.getElementById('input-director-name').value || 'Dr. Sousa Martins';
    const c = prepararDesafioDoDia(dataLocalISO());
    mostrarJogoNovo(`${c.emoji} ${c.nome}. Organiza a equipa e, quando estiveres pronto, inicia o turno.`);
}

// Fechar o relatório do desafio devolve ao menu: não continua em carreira livre
function sairDoDesafioDoDia() {
    recomecarDoZero();
    espacoAtivo = espacoMaisRecente() ?? 1;
    ultimoRelatorio = null;
    document.getElementById('btn-ultimo-relatorio').hidden = true;
    esquecerIndicadores();
    atualizarUI();
    document.getElementById('btn-voltar-jogo').hidden = true;
    atualizarMenuGravacoes();
    document.getElementById('main-menu-overlay').style.display = 'flex';
    document.querySelector('#desafio-dia button').focus();
}

function htmlDesafioRelatorio(r) {
    const { resultado, registo } = r.desafioDia;
    const { data } = state.cenario;
    return `<div class="rel-cenario-fim">
        <h2>${r.cenario.emoji} ${r.cenario.nome}: ${resultado.pontos} pontos</h2>
        <p>${registo.treino ? `Treino. O resultado que conta é o da primeira tentativa: ${registo.oficial.pontos} pontos.` : 'Este é o teu resultado de hoje. Podes repetir para treinar.'}${registo.sequencia > 1 ? ` 🔥 ${registo.sequencia} dias seguidos.` : ''}</p>
        <ul class="desafio-metas">${METAS_DIA.map((m, i) => `<li>${resultado.metas[i] ? '🟩' : '🟥'} ${m.nome}<span class="so-leitor">: ${resultado.metas[i] ? 'cumprida' : 'falhada'}</span></li>`).join('')}</ul>
        <table class="rel-tabela">${htmlParcelas(r.cenario.pontuacao.parcelas)}</table>
        <button type="button" class="btn-secondary" onclick="partilharDesafio('${data}')">Partilhar resultado</button>
    </div>`;
}

// Partilha do telemóvel quando existe; senão copia; sem acesso à área de transferência, mostra o texto para copiar
async function partilharDesafio(data) {
    const texto = textoPartilhaDoDia(data, lerDesafiosDoDia()[data], sequenciaDoDia(data));
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try {
            await navigator.share({ text: texto });
            return;
        } catch (e) {
            if (e.name === 'AbortError') return; // o jogador fechou a partilha
        }
    }
    try {
        await navigator.clipboard.writeText(texto);
        mostrarToast('📋 Resultado copiado. Cola onde quiseres.');
    } catch (e) {
        prompt('Copia o teu resultado:', texto);
    }
}
