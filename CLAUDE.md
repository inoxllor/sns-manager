@AGENTS.md

## Notas para o Claude

- Começa pelo mapa de ficheiros acima e abre só os ficheiros da tarefa. Usa `grep -n` para
  encontrar uma função antes de ler um ficheiro inteiro.
- Para verificar o motor, corre `npm test` ou `npm run simular` e lê o texto.
- Podes abrir e testar o jogo no browser (autorização do RG, 2026-12-20), sobretudo quando
  mexes na interface (`ui.js`, `gestao.js`, `mapa.js`, HTML ou CSS): usa o Chromium/Playwright
  da sessão com `file://` e verifica a consola. Capturas de ecrã só quando ajudam a validar
  ou a mostrar o resultado ao RG.
- Em revisões de PRs de outras IAs, lê só o diff (`git diff main...`) e os testes.
