# SNS Manager: regras para agentes de IA

Jogo de estratégia: gerir uma urgência de um hospital do SNS (Portugal). HTML, CSS e JavaScript puros,
sem build nem dependências em runtime. Abre-se `sns-manager.html` com duplo clique.
Este ficheiro é a regra comum para Claude, Copilot, OpenCode, Codex, Jules e Antigravity.

## Mapa de ficheiros (ler só o que a tarefa precisa)

| Ficheiro | Conteúdo |
|---|---|
| `data/pessoal.js` | `STAFF_INICIAL`, `MERCADO_INICIAL` (equipa e candidatos) |
| `data/equipamentos.js` | `EQUIP_CATALOG` (preço, sectores, efeitos) |
| `data/eventos.js` | `EVENTOS` aleatórios (probabilidade, texto, `aplicar(state)`) |
| `data/liga.js` | `LIGA_INICIAL` (hospitais rivais) |
| `js/config.js` | `SECTORS`, `SALAS`, `ROOM_BASE`, `ECONOMIA` (números de equilíbrio) |
| `js/estado.js` | objeto `state` (todo o estado do jogo, é o que se grava) |
| `js/rng.js` | `aleatorio()`, `definirSemente(n)` |
| `js/regras.js` | `pessoalDoSector`, `equipDoSector`, `ritmoAtendimento`, `fatorMCDT`, `recalcularCapacidades` |
| `js/simulacao.js` | motor sem DOM: `prepararTurno`, `passoSimulacao`, `processarEntradaDoentes`, `processarAtendimento`, `processarFadiga`, `eventosAleatorios`, `fecharTurno`, `simularTurnoCompleto` |
| `js/persistencia.js` | `salvarJogo`, `carregarJogoSalvo`, `aplicarCompatibilidade`, preferências |
| `js/turno.js` | temporizador do browser: `iniciarTurno`, `tickSimulacao`, `concluirTurno` |
| `js/ui.js` | `atualizarUI`, `switchTab`, `logConsole`, `mostrarToast`, avatares, ranking |
| `js/gestao.js` | ações do jogador: alocação, equipamentos, liderança, mercado, farmácia |
| `js/mapa.js` | mapa tático animado (só visual, 520 linhas: evitar ler se a tarefa não é o mapa) |
| `js/main.js` | menu, ajuda, ferramentas de teste no jogo, `window.onload` |
| `sns-manager.html` / `sns-manager.css` | estrutura e estilos |
| `tools/carregar-jogo.js` | carrega o motor no Node para testes |
| `tools/simular.js` | simula turnos e imprime um resumo em texto |
| `docs/decisoes.md` | decisões de design já tomadas (não rediscutir) |

## Convenções

- Português de Portugal em código, comentários, textos do jogo e commits.
- Scripts clássicos (sem `import`/`export`, sem módulos ES): funcionam em `file://`.
  Tudo é global; a ordem dos `<script>` no HTML importa (dados → motor → interface).
  Um ficheiro novo em `js/` ou `data/` tem de entrar no HTML; se for do motor, também em
  `FICHEIROS_MOTOR` (`tools/carregar-jogo.js`), pela mesma ordem. Há um teste que verifica.
- Todo o estado em `state`. Um campo novo precisa de valor por omissão em
  `aplicarCompatibilidade()` (`js/persistencia.js`), senão os jogos gravados partem. Há um teste.
- O motor (`regras.js`, `simulacao.js`) não toca no DOM. Fala com a interface só por
  `logConsole()` e `mostrarToast()`. Lógica nova vai para o motor; o ecrã fica em `ui.js`/`gestao.js`.
- Aleatoriedade do jogo sempre com `aleatorio()`, nunca `Math.random()` (exceto em `mapa.js`).
- Conteúdo (nomes, textos, eventos, equipamentos) vai para `data/`, não para o código.
- Números de equilíbrio vão para `js/config.js` ou `data/`, com comentário.

## Comandos

```bash
npm install          # uma vez (só instala o Biome)
npm test             # testes node:test, sem browser
npm run simular      # 20 turnos com semente 1; opções: -- --turnos 10 --semente 7 --json
npx biome check --write .   # formatar e corrigir estilo antes de cada commit
```

Antes de entregar: `npm test` e `npx biome ci .` sem erros. Se mudares o equilíbrio,
mostra o resumo de `npm run simular` antes e depois.

## Fluxo de trabalho

- Uma tarefa = um branch = um PR. O GitHub Actions corre testes e Biome em cada PR.
- Alterações pequenas e focadas; não reformatar nem renomear código fora da tarefa.
- Funcionalidade nova no motor leva teste em `tests/` (copiar o estilo dos existentes).

## Não ler

`node_modules/`, `package-lock.json`. `js/mapa.js` e `sns-manager.css` só se a tarefa for sobre eles.
