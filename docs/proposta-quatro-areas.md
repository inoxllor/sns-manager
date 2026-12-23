# Proposta de navegação em quatro áreas

## Objectivo

Agrupar a navegação existente em quatro áreas de gestão, sem substituir os sistemas de jogo,
sem duplicar estado e sem alterar o motor de simulação. A proposta é uma camada de organização
da interface; as funcionalidades actuais continuam a ser as fontes de verdade.

## Diagnóstico da interface actual

A navegação de `sns-manager.html` já expõe separadores para Urgência ao vivo, Mapa táctico,
Gabinete, Liderança e escalas, Recrutamento, Alocação e equipamentos e Liga e indicadores.
A ajuda do jogo esclarece que a meta-gestão fica indisponível durante o turno, enquanto a
urgência, o mapa, a alocação e os indicadores permanecem acessíveis.

Assim, o trabalho deve ser uma reorganização progressiva dos pontos de entrada, não uma
reescrita dos módulos.

## Estrutura proposta

### 1. Urgência ao Vivo

Agrupa os separadores actuais:
- `simulacao`: estado do turno, filas, tempos e indicadores operacionais;
- `tactical`: mapa táctico e painéis contextuais das salas;
- `alocacao`: alocação de profissionais e equipamentos que já esteja disponível durante o turno.

O mapa táctico deve ser a vista operacional principal. A planta e os dados agregados de
`estadoOperacional()` continuam a ser a fonte de informação; os marcadores animados permanecem
apenas representação visual, nunca registos clínicos individuais.

### 2. Gabinete do Diretor

Agrupa:
- `gabinete`: assuntos e decisões do director;
- funcionalidades de imprensa já existentes, incluindo notícias e conferências;
- pedidos e reconhecimento dos profissionais quando apresentados no gabinete.

A agenda/calendário só deve ser adicionada se existir uma funcionalidade real correspondente.
Não apresentar itens de interface sem acção implementada.

### 3. Recursos Humanos e Logísticos

Agrupa:
- `lideranca`: liderança e escalas;
- `mercado`: recrutamento, olheiros, negociação e internato;
- `alocacao`: gestão estrutural de equipamentos, farmácia e obras, respeitando o bloqueio
  durante o turno.

A mesma vista pode ter sub-separadores para Pessoas, Escalas, Equipamentos, Farmácia e Obras,
mas cada sub-separador deve reutilizar os controlos e funções existentes.

### 4. Liga SNS

Agrupa:
- `ranking`: classificação e indicadores existentes;
- objectivos e evolução apenas quando suportados pelo estado real do jogo.

A documentação de design identifica a Liga como estática. Não simular evolução, rivais ou
objectivos dinâmicos na interface antes de existir lógica correspondente no motor.

## Visão Global do Diretor

A visão global deve ser um resumo de leitura rápida, não uma quinta área funcional. Pode
apresentar apenas dados já disponíveis:
- estado do turno e ocupação/alertas operacionais;
- saldo e reputação;
- mensagens/decisões pendentes do gabinete;
- estado da equipa e cobertura, se calculados pelos sistemas existentes;
- posição na Liga, sem sugerir actualização dinâmica enquanto a Liga for estática.

Cada indicador deve ligar à área onde o jogador pode agir. Não criar campos novos em `state`
para métricas que possam ser derivadas dos dados existentes.

## Regras de interacção

1. Manter a navegação por teclado, nomes acessíveis e estados seleccionados.
2. Durante o turno, manter os bloqueios actuais de meta-gestão; não desbloquear escalas,
   recrutamento ou decisões de gabinete por mera reorganização visual.
3. Os atalhos para mapa, urgência e indicadores devem continuar acessíveis durante o turno.
4. Em mobile, as quatro áreas devem continuar utilizáveis sem depender apenas de hover.
5. Manter todos os temas existentes e as preferências de tamanho de letra/alto contraste.
6. Não alterar a persistência nem o formato dos jogos gravados.

## Sequência recomendada

1. Introduzir os quatro grupos de navegação e mapear os separadores existentes para sub-áreas,
   mantendo temporariamente os IDs actuais usados por `switchTab()`.
2. Validar que cada acção existente continua acessível e que o bloqueio durante o turno não muda.
3. Construir a Visão Global usando exclusivamente valores existentes e links para as áreas.
4. Só depois, em tarefas separadas, desenvolver funcionalidades novas (por exemplo, agenda
   executável ou Liga dinâmica), cada uma com especificação de motor, testes e impacto na
   persistência quando aplicável.

## Critérios de aceitação

- Nenhum separador ou acção existente fica inacessível.
- `switchTab()` continua a activar os painéis correctos.
- Os bloqueios de meta-gestão durante o turno mantêm-se.
- Navegação testada em desktop e mobile, nos temas Comando, Hospital e Retro.
- `npm test`, `npx biome ci .` e o teste de browser passam.
- Não há alterações ao motor, ao equilíbrio, ao RNG ou ao formato dos saves nesta fase.
