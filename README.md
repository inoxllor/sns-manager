# 🏥 SNS Manager

Jogo de estratégia de gestão de um serviço de urgência hospitalar no Serviço Nacional de Saúde (SNS), em Portugal.

O jogador gere pessoal, equipamentos, farmácia e lideranças de um serviço de urgência, escolhe a estratégia de escalas e enfrenta turnos com chegada de doentes, fadiga das equipas e eventos aleatórios.

## Como jogar

O jogo é feito só com HTML, CSS e JavaScript, sem dependências nem passo de compilação.

1. Clonar o repositório.
2. Abrir `sns-manager.html` num browser.

Para servir localmente (opcional):

```bash
python3 -m http.server 8000
# depois abrir http://localhost:8000/sns-manager.html
```

## Estrutura

| Ficheiro | Conteúdo |
|---|---|
| `sns-manager.html` | Estrutura da interface, menu inicial e regras |
| `sns-manager.css` | Estilos e temas visuais |
| `sns-manager.js` | Lógica do jogo: simulação de turnos, doentes, pessoal, equipamentos e ranking |
