# Validação da experiência (fase 7, 2026-12-24)

Este documento separa três coisas que não se substituem:

| Tipo | O que é | Feito? |
|---|---|---|
| Testes automáticos | Código que verifica o motor e a interface, com resultado certo ou errado | Sim |
| Avaliação heurística simulada | Doze guiões automáticos que imitam a forma de jogar de um perfil, e a leitura dos resultados por uma IA | Sim |
| Testes com pessoas | Jogadores reais a usar o jogo | **Não.** Nenhum foi feito |

Os perfis abaixo **não são pessoas nem participantes**. Mostram que um caminho funciona e se consegue ler; não mostram
se alguém o percebe à primeira nem se é divertido. O perfil de daltonismo, por exemplo, retira as cores do ecrã e confirma
que há texto: não representa a experiência de uma pessoa daltónica.

## Testes automáticos

- `npm test`: motor, gravações antigas, relatório, alertas, desafios, ajuda.
- `npx biome ci .`: formato e lint.
- `npm run testar:browser`: Chromium com percursos por tema em `tools/browser/`.
- `npm run simular` e `tools/auditar-epocas.js`: equilíbrio em 20 turnos e em épocas de 56.

## Perfis simulados (`tools/browser/perfis.js`)

| Perfil | Ecrãs | O que o guião verifica |
|---|---|---|
| Principiante | PC, telemóvel | Começa e acaba um turno só com o que está à vista |
| Experiente | PC, telemóvel | Atalhos 1 a 4, barra de espaço, 4×, relatório desligado |
| Casual | PC, telemóvel | Seis turnos sem gerir nada, sem ficar preso; gravação automática |
| Estratega | PC, telemóvel | Objetivo, decisões, gravar e carregar, mais de 110 turnos (duas épocas) |
| Emergências | PC, telemóvel | Cenário de acidente, alerta crítico que abre a sala, gargalo no relatório |
| Gestor de equipas | PC, telemóvel | Escala, ficha, proposta de contrato |
| Finanças | PC, telemóvel | As parcelas somam o total e a tesouraria bate com os saldos |
| Daltonismo | PC, telemóvel | Ecrã sem cor: salas, gravidade e metas leem-se em texto |
| Baixa visão | PC, telemóvel | Texto a 140% sem transbordar; contraste AA nas quatro áreas dos nove temas |
| Só teclado | PC, tablet deitado | Tudo com nome e alcançável, foco visível, janelas que prendem o foco e fecham com Escape |
| Telemóvel pequeno | 320×568 | Jornada completa por toque |
| Tablet | 820×1180, 1180×820 | Jornada completa por toque |

Jornada completa: abrir, hospital novo, turno, triagem, exames, altas, gargalo, pausa e retoma, fecho, relatório, gestão,
gravar e carregar.

## Problemas encontrados e corrigidos nesta fase

1. Nos temas Retro e Alto contraste, a área ativa do menu tinha texto quase invisível (1,4:1).
2. Contraste abaixo de 4,5:1 em avisos e botões dos temas Hospital, Mar, Papel, Noite e Esmeralda.
3. No relatório, na ficha e nas preferências, o Tab saía para a página de trás; as preferências não fechavam com Escape.
4. O avatar só se escolhia com o rato.
5. O registo fixo tapava o botão que recebia o foco do teclado.
6. Quatro listas das chefias e três campos do menu não tinham nome para leitores de ecrã.
7. Muitas notificações juntas tapavam botões: ficam no máximo três.
8. Os valores em euros misturavam formatos (€6,000 e €6 000): agora é sempre o português.

## Equilíbrio

Comparação da versão anterior à fase 1 (`7c43769`) com a atual: `npm run simular` igual nas sementes 1, 7 e 42 (20 turnos) e
auditoria de épocas de 56 turnos sem diferenças em nenhuma métrica. As sete fases não alteraram o motor clínico, as
probabilidades, a economia nem a sequência aleatória.

## Limites conhecidos

- Só Chromium. Safari, Firefox e aparelhos reais não foram testados; o tamanho e o toque são emulados.
- Não foi usado nenhum leitor de ecrã: só se confirmou que os controlos têm nome.
- O contraste não é medido sobre gradientes e imagens (incluindo a planta).
- Na auditoria de épocas, "Escala automática" dá os mesmos números que "Sem gestão". Já era assim antes destas fases.
- Sem gestão, a equipa inicial falha muitos turnos: o jogo espera que o jogador contrate. Se isso desanima um principiante
  só se descobre com pessoas.
- Próximo passo recomendado: 5 pessoas que nunca viram o jogo, 15 minutos cada, sem ajuda.
