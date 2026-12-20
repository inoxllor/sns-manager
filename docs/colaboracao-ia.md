# Trabalhar com IAs gratuitas neste repositório

Todas as IAs seguem o `AGENTS.md`. Cada uma trabalha no seu branch e entrega por PR;
o GitHub Actions só deixa passar código com testes e Biome sem erros.

## OpenCode com chaves gratuitas

O `opencode.json` na raiz não tem chaves. As chaves ficam no teu computador, de uma destas formas:

- no OpenCode, com o comando `/connect` (guarda a chave fora do repositório); ou
- em variáveis de ambiente: `MISTRAL_API_KEY`, `GEMINI_API_KEY` (Google AI Studio) e `GROQ_API_KEY`.

Nunca escrever chaves em ficheiros do repositório.

O modelo por omissão é `mistral/codestral-latest`. Para trocar numa sessão, usa `/models`
ou arranca com `opencode -m <modelo>`:

| Modelo | Quando usar |
|---|---|
| `mistral/codestral-latest` | código do dia a dia: funções pequenas, testes, CSS |
| `google/gemini-2.5-flash` | ler vários ficheiros de uma vez, perguntas sobre o código, conteúdo para `data/` |
| `google/gemini-2.5-pro` | tarefas mais difíceis, dentro da quota diária gratuita |
| `groq/openai/gpt-oss-120b` | respostas muito rápidas, revisões preliminares de um diff |

Os nomes seguem o catálogo models.dev usado pelo OpenCode e podem mudar; se um falhar, escolhe outro em `/models`.

## Divisão de tarefas

- IAs gratuitas: conteúdo em `data/` (nomes, eventos, equipamentos), CSS, ecrãs a partir de uma
  especificação, testes simples copiados dos existentes, primeira revisão de PRs.
- Claude: arquitetura, motor de simulação, equilíbrio difícil, especificações e revisão final (só o diff).

## Pedidos que poupam tokens

- Apontar o ficheiro e a função: "em `js/simulacao.js`, `processarFadiga`".
- Uma tarefa por conversa; limpar o contexto entre tarefas.
- Pedir `npm test` e `npm run simular` em vez de abrir o jogo.
