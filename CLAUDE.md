@AGENTS.md

## Notas para o Claude

- Começa pelo mapa de ficheiros acima e abre só os ficheiros da tarefa. Usa `grep -n` para
  encontrar uma função antes de ler um ficheiro inteiro.
- Para verificar comportamento, corre `npm test` ou `npm run simular` e lê o texto.
  Não abras o browser nem tires capturas de ecrã salvo pedido explícito.
- Em revisões de PRs de outras IAs, lê só o diff (`git diff main...`) e os testes.
