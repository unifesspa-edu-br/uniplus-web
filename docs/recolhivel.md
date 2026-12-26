# Bloco recolhível (`ui-recolhivel`)

Um bloco que abre e fecha pelo título, para o conteúdo de consulta que alongaria a tela. O título é um
botão dentro de um título de seção; o botão informa por `aria-expanded` se o bloco está aberto.

| Entrada  | Para que serve                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------- |
| `titulo` | O texto do botão. Título longo quebra em mais de uma linha, sem rolagem horizontal.                           |
| `aberto` | Se o bloco está aberto. Aceita `[(aberto)]`: a tela pode abri-lo depois e fica sabendo quando o usuário muda. |
| `nivel`  | O nível de título anunciado (`aria-level`). Sem ele, vale o do elemento, 3.                                   |

O conteúdo fechado continua na página, só escondido: um envio de arquivo em andamento dentro dele não se
perde. Quem leva o foco a um campo dentro do bloco precisa abri-lo antes.
