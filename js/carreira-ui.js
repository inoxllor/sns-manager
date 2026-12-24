// --- CARREIRA DO DIRETOR (interface do Gabinete): prestígio, hospitais, prémios e propostas ---
// O motor está em js/carreira.js.
const NOME_DIMENSAO = { central: 'hospital central', grande: 'hospital grande', medio: 'hospital médio' };

function renderizarCarreira() {
    const el = document.getElementById('gabinete-carreira');
    if (!el || !state.carreira) return;
    const c = state.carreira;
    const classe = c.prestigio >= 60 ? 'nota-alta' : c.prestigio >= 30 ? 'nota-media' : 'nota-baixa';
    const propostas = c.propostas.length
        ? `<div class="gabinete-assunto carreira-propostas">
            <h4>📨 Propostas para dirigir outro hospital</h4>
            <div class="gabinete-meta">Válidas até ao fim da próxima época. Aceitar recomeça noutro hospital: equipa, contas, liga e tutela novas; o diretor e a carreira continuam.</div>
            <div class="gabinete-opcoes">${c.propostas
                .map(
                    (p) =>
                        `<button class="btn-success" onclick="aceitarPropostaUI('${p.id}')" ${state.shiftRunning ? 'disabled' : ''}>${p.nome}<small>${NOME_DIMENSAO[p.dimensao] || p.dimensao} · ${p.regiao} · tesouraria €${(CARREIRA.orcamento[p.dimensao] || 0).toLocaleString('pt-PT')}</small></button>`,
                )
                .join('')}</div>
        </div>`
        : `<p class="ficha-legenda">Cumpre pelo menos ${CARREIRA.propostasMinCumpridos} objetivos da tutela numa época para receber propostas de hospitais maiores.</p>`;
    const hospitais = c.hospitais
        .map(
            (h) =>
                `<li><span>${h.nome}</span><span>${h.epocas} época(s) · ${h.turnos} turno(s)${h.saida === 'despedido' ? ' · despedido' : h.saida ? ' · saiu' : ' · atual'}</span></li>`,
        )
        .join('');
    const premios = c.premios.length
        ? `<div class="ficha-perks">${c.premios
              .map((p) => `<span class="ficha-perk" title="${p.hospital}, época ${p.epoca}">${p.emoji} ${p.titulo}</span>`)
              .join('')}</div>`
        : '<p class="ficha-legenda">Ainda sem prémios: chegam no fim das épocas.</p>';
    el.innerHTML = `
        <div class="ficha-linha"><span>Prestígio do diretor</span><span class="ficha-barra"><span style="width:${c.prestigio}%"></span></span><span class="ficha-nota ${classe}">${c.prestigio}</span></div>
        ${propostas}
        <h4 class="carreira-titulo">Hospitais</h4>
        <ul class="tutela-objetivos carreira-hospitais">${hospitais}</ul>
        <h4 class="carreira-titulo">Prémios</h4>
        ${premios}`;
}

function aceitarPropostaUI(id) {
    const r = aceitarProposta(id);
    if (!r.ok) {
        mostrarToast(
            r.motivo === 'turno_a_decorrer' ? '⏳ Só se muda de hospital entre turnos.' : '⚠️ Esta proposta já não está disponível.',
        );
        return;
    }
    mostrarToast(`👔 Nova direção clínica: ${r.hospital}.`);
    salvarJogo(true);
    atualizarUI();
}
