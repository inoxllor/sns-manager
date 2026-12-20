# 🏥 SNS Manager

Jogo de estratégia de gestão de um serviço de urgência hospitalar no Serviço Nacional de Saúde (SNS), em Portugal.

O jogador gere pessoal, equipamentos, farmácia e lideranças de um serviço de urgência, escolhe a estratégia de escalas e enfrenta turnos com chegada de doentes, fadiga das equipas e eventos aleatórios.

## Como jogar

**Jogar online:** https://inoxllor.github.io/sns-manager/ (GitHub Pages, publicado pelo GitHub Actions sempre que `main` muda e os testes passam).

O jogo é feito só com HTML, CSS e JavaScript, sem dependências nem passo de compilação. Para jogar localmente:

1. Clonar o repositório.
2. Abrir `sns-manager.html` num browser.

Para servir localmente (opcional):

```bash
python3 -m http.server 8000
# depois abrir http://localhost:8000/sns-manager.html
```

## Desenvolvimento

Precisa de Node 22 ou mais recente (só para testes e ferramentas; o jogo não precisa).

```bash
npm install        # instala o Biome (formatador e linter)
npm test           # testes automáticos sem browser
npm run simular    # simula 20 turnos e imprime um resumo
```

## Estrutura

| Pasta / ficheiro | Conteúdo |
|---|---|
| `sns-manager.html` | Estrutura da interface, menu inicial e regras |
| `sns-manager.css` | Estilos e temas visuais |
| `js/` | Lógica do jogo: motor de simulação, interface, mapa, gravação |
| `data/` | Conteúdo editável: pessoal, mercado, equipamentos, eventos, liga |
| `tests/` | Testes `node:test` |
| `tools/` | Carregar o motor no Node e simular turnos em texto |
| `docs/` | Decisões de design e guia para trabalhar com IAs gratuitas |
| `AGENTS.md` / `CLAUDE.md` | Regras e mapa do código para assistentes de IA |
