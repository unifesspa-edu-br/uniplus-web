export const CASOS_DE_RECUSA = [
  {
    nome: 'terceiro parágrafo',
    texto: 'Um\n\nDois\n\n`Três`',
    avisos: [
      {
        linha: 5,
        mensagem: 'Código, entre crases, cercado ou recuado em quatro espaços, não é aceito.',
      },
    ],
  },
  {
    nome: 'item de lista',
    texto: 'Texto\n\n- Item\n- `Código`',
    avisos: [
      {
        linha: 4,
        mensagem: 'Código, entre crases, cercado ou recuado em quatro espaços, não é aceito.',
      },
    ],
  },
  {
    nome: 'célula de tabela',
    texto: '| A | B |\n| - | - |\n| x | `código` |',
    avisos: [
      {
        linha: 3,
        mensagem: 'Código, entre crases, cercado ou recuado em quatro espaços, não é aceito.',
      },
    ],
  },
  {
    nome: 'título seis',
    texto: '###### Título',
    avisos: [{ linha: 1, mensagem: 'Título de nível 5 ou 6 não é aceito; use até o nível 4.' }],
  },
];

export const CASOS_DE_ANINHAMENTO_EXCESSIVO = [
  '>'.repeat(129) + 'x',
  '>'.repeat(150) + 'x',
  '> '.repeat(129) + 'x',
];
