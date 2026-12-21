---
status: accepted
date: 2026-12-21
decision-makers:
  - 'Tech Lead (CTIC)'
consulted: []
informed: []
---

# ADR-0034: Botão indisponível com aria-disabled e motivo

> **Aceita em 2026-12-21** pelo Tech Lead (CTIC), com o alcance proposto: botões, em código novo ou alterado.

## Contexto e enunciado do problema

Em vários diálogos e telas, um botão fica sem uso por um tempo: enquanto um pedido está em curso,
enquanto falta algo para continuar ou enquanto a operação não é permitida. O atributo `disabled`
do HTML tira o botão da ordem do Tab. Quem navega pelo teclado ou usa leitor de tela não chega ao
botão, não sabe que ele existe e não recebe o motivo. Em diálogo, o foco ainda pode ser perdido
quando o botão focado se torna `disabled` no meio de um pedido.

A uniplus-web#2492 corrigiu isso nos diálogos que fecham pelo botão × e pelo rodapé: o botão
continua no Tab, fica marcado com `aria-disabled="true"` e aponta, por `aria-describedby`, para um
texto que explica o motivo. O clique é recusado pelo próprio componente. Esse par de atributos foi
escrito à mão em dezenas de botões, e cada novo diálogo precisava repeti-lo. Falta uma regra
escrita que diga quando usar o padrão e quando o `disabled` nativo continua valendo.

## Drivers da decisão

A regra é uma escolha do projeto. Os critérios abaixo são a referência de acessibilidade que ela
procura atender.

- WCAG 2.1, critério 2.4.3 (ordem do foco): o botão indisponível deve continuar alcançável pelo Tab.
- WCAG 2.1, critério 4.1.2 (nome, função e valor): o estado de indisponível deve ser informado ao
  leitor de tela.
- WCAG 2.1, critério 3.3.2 (rótulos ou instruções) e e-MAG 3.1: o motivo da indisponibilidade deve
  estar escrito em texto presente na tela.
- Uma regra só, escrita em um lugar, em vez de atributos repetidos botão a botão.

## Opções consideradas

- `aria-disabled="true"` com `aria-describedby` apontando para o texto do motivo, e o clique
  recusado pelo componente.
- `disabled` nativo.
- `aria-disabled="true"` sem motivo escrito.
- Ocultar o botão enquanto ele não pode ser usado.

## Resultado da decisão

**Escolhida:** `aria-disabled="true"` com `aria-describedby` apontando para um texto presente na
tela, e clique recusado pelo componente que é dono da ação.

Um botão indisponível por motivo temporário continua no Tab. Enquanto estiver indisponível, tem
`aria-disabled="true"` e `aria-describedby` com o `id` de um texto que explica o motivo; sem
motivo, os dois atributos saem. O componente dono da ação recusa o clique com uma guarda que diz o
que ela protege, porque `aria-disabled` não impede o clique. Não se usa `disabled` nativo para
indisponibilidade temporária, salvo a exceção descrita adiante.

A diretiva `uiIndisponivelPeloMotivo`, em `@uniplus/shared-ui`, liga os dois atributos a partir do
`id` do motivo. Ela vale só para `button`, não recusa o clique e não liga `aria-busy`, que
continua escrito no botão principal da operação.

A decisão vale só para botões e só para código novo ou alterado. Campos e `fieldset` com
`disabled` nativo ficam fora desta decisão e dependem de outra. O `disabled` nativo continua
permitido onde o botão não pode ser usado por validação de formulário que o próprio campo explica;
essa é a única exceção à regra acima.

## Consequências

### Positivas

- Quem usa teclado ou leitor de tela encontra o botão e ouve por que ele não pode ser usado.
- O foco não se perde quando o botão se torna indisponível durante um pedido.
- A regra fica em um lugar: a diretiva e esta decisão.

### Negativas

- O componente precisa de uma guarda de clique com nome de domínio; esquecer a guarda deixa o
  botão aparentando indisponibilidade, mas clicável.
- O motivo precisa existir como texto na tela, com `id` estável.

### Neutras

- Diálogos já migrados na #2492 continuam como estão; os demais passam ao padrão quando forem
  alterados.

## Confirmação

- Testes de unidade: `esperarBotaoDoRodapeEmOperacao` confere que o botão tem `aria-disabled="true"`,
  não tem `disabled` e tem `aria-describedby` preenchido. `esperarOperacaoEmCurso` confere também que
  o texto apontado existe e traz a frase do motivo. A recusa do clique é conferida no teste de cada
  componente dono da ação.
- Testes E2E dos diálogos, na largura de 320 px e na de computador, com o tema de alto contraste.
- Análise do código: `disabled` nativo para indisponibilidade temporária de botão, em código novo
  ou alterado, é recusado, exceto na validação de formulário que o próprio campo explica.

## Prós e contras das opções

### `aria-disabled` com motivo

- Bom, porque o botão continua no Tab e o motivo é lido.
- Ruim, porque o clique precisa de guarda no componente.

### `disabled` nativo

- Bom, porque o navegador recusa o clique sozinho.
- Ruim, porque o botão sai do Tab e não explica o motivo.

### `aria-disabled` sem motivo

- Bom, porque o botão continua no Tab.
- Ruim, porque o leitor de tela anuncia só «indisponível», sem dizer por quê.

### Ocultar o botão

- Bom, porque não há botão para usar errado.
- Ruim, porque quem navega perde o lugar e não sabe que a ação existe.

## Mais informações

- uniplus-web#2492 e #614: diálogo que não pode ser fechado durante a operação.
- uniplus-web#2548: trata do `ui-dialog`, em que a frase do motivo existe só para o leitor de tela.
  A decisão não muda: o motivo continua sendo texto escrito na tela, e a #2548 vai fazer o
  `ui-dialog` cumpri-la.
- ADR-0023: estratégia de interface com o Uni+ DS e componentes `ui-*`.
- ADR-0032: apoio de teste unitário em lib restrita aos testes.
