# Decisões de design já tomadas

Lista curta para não voltar a discutir. Acrescentar uma linha por decisão nova, com a data.

- 2026-12-20: Sem build, sem frameworks, sem módulos ES. O jogo tem de abrir com duplo clique em
  `sns-manager.html` (em `file://` os módulos ES não funcionam).
- 2026-12-20: Código dividido em `js/` (lógica) e `data/` (conteúdo editável sem tocar na lógica).
- 2026-12-20: O motor (`js/regras.js`, `js/simulacao.js`) não usa o DOM, para ser testado no Node.
- 2026-12-20: Aleatoriedade do jogo por `aleatorio()` com semente opcional. No browser, sem semente,
  usa `Math.random`. O mapa animado usa `Math.random` à parte por ser só visual.
- 2026-12-20: Testes com `node:test` (sem dependências). Formatação e lint com Biome
  (4 espaços, aspas simples, linhas até 140 colunas).
- 2026-12-20: Um passo de simulação = 15 minutos; turno de 12 h (48 passos) mais prorrogação
  até Reanimação e Laranja ficarem vazias.
- 2026-12-20: Lacunas conhecidas, a tratar na fase 1 do roadmap: a fadiga não recupera nem afeta
  o ritmo; experiência e especialidade são decorativas; o stock da farmácia nunca é consumido;
  `labFast` e `rxDigital` não têm uso; a liga é estática.
- 2026-12-20: Publicado no GitHub Pages pelo GitHub Actions (job `publicar` em `ci.yml`), só em `main` e
  depois dos testes. O site leva só os ficheiros do jogo; `index.html` redireciona para `sns-manager.html`.
