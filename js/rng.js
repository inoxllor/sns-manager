// --- GERADOR ALEATÓRIO DA SIMULAÇÃO ---
// Toda a aleatoriedade que afeta o resultado do jogo passa por aleatorio().
// Sem semente usa Math.random (comportamento normal no browser).
// Com definirSemente(n) a sequência fica reprodutível (testes e tools/simular.js).
// O mapa animado (js/mapa.js) usa Math.random à parte, por ser só visual.
let _geradorAleatorio = Math.random;

function definirSemente(semente) {
    if (semente === null || semente === undefined) {
        _geradorAleatorio = Math.random;
        return;
    }
    let a = semente >>> 0;
    _geradorAleatorio = function mulberry32() {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function aleatorio() {
    return _geradorAleatorio();
}
