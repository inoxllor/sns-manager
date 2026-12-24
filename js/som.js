// --- SOM (interface): ambiente da urgência e avisos, feitos na hora com Web Audio (sem ficheiros) ---
// O ambiente só toca com o turno a correr e a página à vista. A escolha fica no browser e não no jogo gravado.
// Nenhuma informação existe só em som: tudo o que toca aparece também no ecrã.
let audio = null; // { ctx, geral, ambiente }, criado no primeiro som: antes de um clique o browser não deixa
let ultimoMonitor = 0;
let ultimoAlarme = 0;

const SOM_BASE = Object.freeze({ ligado: true, volume: 50 });
let preferenciaSom = lerPreferenciaSom();

function lerPreferenciaSom() {
    try {
        const p = JSON.parse(localStorage.getItem('sns_som')) || {};
        return {
            ligado: p.ligado !== false,
            volume: Number.isFinite(p.volume) ? Math.min(100, Math.max(0, p.volume)) : SOM_BASE.volume,
        };
    } catch (e) {
        return { ...SOM_BASE };
    }
}

function mudarSom(mudanca) {
    preferenciaSom = { ...preferenciaSom, ...mudanca };
    try {
        localStorage.setItem('sns_som', JSON.stringify(preferenciaSom));
    } catch (e) {}
    if (audio) audio.geral.gain.setTargetAtTime(volumeSom(), audio.ctx.currentTime, 0.05);
    mostrarPreferenciaSom();
    sincronizarAmbiente();
}

function alternarSom() {
    mudarSom({ ligado: !preferenciaSom.ligado });
    if (preferenciaSom.ligado) tocarSom('inicio'); // amostra, para se saber a que volume está
}

function mostrarPreferenciaSom() {
    const { ligado, volume } = preferenciaSom;
    const botao = document.getElementById('btn-som');
    botao.textContent = ligado ? '🔊 Som ligado' : '🔇 Som desligado';
    botao.setAttribute('aria-pressed', String(ligado));
    document.getElementById('pref-som').checked = ligado;
    const barra = document.getElementById('pref-som-volume');
    barra.value = volume;
    barra.disabled = !ligado;
}

const volumeSom = () => (preferenciaSom.ligado ? (preferenciaSom.volume / 100) ** 2 : 0);

function prepararAudio() {
    if (!preferenciaSom.ligado) return null;
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return null;
    if (!audio) {
        const ctx = new Contexto();
        const geral = ctx.createGain();
        geral.gain.value = volumeSom();
        geral.connect(ctx.destination);
        audio = { ctx, geral, ambiente: null };
    }
    if (audio.ctx.state === 'suspended' && !document.hidden) audio.ctx.resume().catch(() => {});
    return audio;
}

// Uma nota: frequência em Hz, começo e duração em segundos
function nota(frequencia, comeco, duracao, { volume = 0.2, forma = 'sine', ate = null } = {}) {
    const { ctx, geral } = audio;
    const t = ctx.currentTime + comeco;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = forma;
    o.frequency.setValueAtTime(frequencia, t);
    if (ate) o.frequency.linearRampToValueAtTime(ate, t + duracao);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    o.connect(g).connect(geral);
    o.start(t);
    o.stop(t + duracao + 0.05);
}

const SONS = {
    // Os dois tons do altifalante do hospital, a subir no início e a descer no fim
    inicio: () => {
        nota(523, 0, 0.6);
        nota(659, 0.3, 0.9);
    },
    fim: () => {
        nota(659, 0, 0.6);
        nota(523, 0.3, 1);
    },
    alarme: () => {
        for (const t of [0, 0.22, 0.44]) nota(880, t, 0.14, { volume: 0.12, forma: 'square' });
    },
    ambulancia: () => {
        for (let i = 0; i < 4; i++) nota(i % 2 ? 660 : 880, i * 0.4, 0.42, { volume: 0.06, forma: 'triangle' });
    },
    crise: () => {
        for (const t of [0, 0.7]) nota(320, t, 0.6, { volume: 0.14, forma: 'sawtooth', ate: 640 });
    },
    caso: () => {
        nota(784, 0, 0.25, { volume: 0.12 });
        nota(988, 0.12, 0.35, { volume: 0.12 });
    },
    medalha: () => {
        [523, 659, 784, 1047].forEach((f, i) => {
            nota(f, i * 0.12, i === 3 ? 0.9 : 0.25, { forma: 'triangle' });
        });
    },
    monitor: () => nota(1046, 0, 0.09, { volume: 0.05 }),
};

function tocarSom(nome) {
    if (document.hidden || !prepararAudio()) return;
    SONS[nome]();
}

// Vários alarmes no mesmo instante soam como um só
function tocarAlarme(nome = 'alarme') {
    const agora = performance.now();
    if (agora - ultimoAlarme < 4000) return;
    ultimoAlarme = agora;
    tocarSom(nome);
}

// Murmúrio da sala de espera: ruído grave em ciclo, com o volume a acompanhar os doentes que lá estão
function criarAmbiente() {
    const { ctx, geral } = audio;
    const segundos = 4;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * segundos, ctx.sampleRate);
    const dados = buffer.getChannelData(0);
    let v = 0;
    for (let i = 0; i < dados.length; i++) {
        v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; // só som: não passa por aleatorio()
        dados[i] = v * 3;
    }
    // O fim do ciclo funde-se com o princípio, para não se ouvir um estalido
    const fusao = Math.floor(ctx.sampleRate * 0.2);
    for (let i = 0; i < fusao; i++) {
        const p = i / fusao;
        const j = dados.length - fusao + i;
        dados[j] = dados[j] * (1 - p) + dados[i] * p;
    }
    const fonte = ctx.createBufferSource();
    const filtro = ctx.createBiquadFilter();
    const ganho = ctx.createGain();
    fonte.buffer = buffer;
    fonte.loop = true;
    fonte.loopStart = 0.2;
    filtro.type = 'lowpass';
    filtro.frequency.value = 500;
    ganho.gain.value = 0;
    fonte.connect(filtro).connect(ganho).connect(geral);
    fonte.start();
    return { fonte, ganho };
}

function ambienteDeveTocar() {
    return preferenciaSom.ligado && !document.hidden && ['curso', 'prorrogacao'].includes(faseDoTurno());
}

// Liga ou desliga o ambiente conforme o estado do turno (chamada por sincronizarControlosTurno, js/turno.js)
function sincronizarAmbiente() {
    if (!ambienteDeveTocar()) {
        if (audio?.ambiente) {
            const { fonte, ganho } = audio.ambiente;
            ganho.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.1);
            fonte.stop(audio.ctx.currentTime + 0.6);
            audio.ambiente = null;
        }
        return;
    }
    if (!prepararAudio()) return;
    if (!audio.ambiente) audio.ambiente = criarAmbiente();
    ajustarAmbiente();
}

function ajustarAmbiente() {
    if (!audio?.ambiente) return;
    const doentes = state.flow.admissao + state.flow.triagem + SALAS.reduce((t, s) => t + state.rooms[s].current, 0);
    audio.ambiente.ganho.gain.setTargetAtTime(0.08 + Math.min(0.25, doentes / 300), audio.ctx.currentTime, 0.5);
}

// Em cada passo do turno (js/turno.js). O monitor da Reanimação ouve-se quando lá há alguém, ao mesmo ritmo em 1× e 4×.
function somDoPasso() {
    ajustarAmbiente();
    const agora = performance.now();
    if (state.rooms.reanima.current === 0 || agora - ultimoMonitor < 1400) return;
    ultimoMonitor = agora;
    tocarSom('monitor');
}

document.addEventListener('visibilitychange', sincronizarAmbiente);
mostrarPreferenciaSom();
