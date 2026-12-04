export const CASOS_DE_RECUSA = [
  { nome: 'citação', texto: '> Texto', avisos: [{ linha: 1, mensagem: 'Citação não é aceita.' }] },
  {
    nome: 'separação',
    texto: '---',
    avisos: [{ linha: 1, mensagem: 'Linha de separação não é aceita.' }],
  },
  {
    nome: 'terceiro parágrafo',
    texto: 'Um\n\nDois\n\n`Três`',
    avisos: [{ linha: 5, mensagem: 'Código em linha não é aceito.' }],
  },
  {
    nome: 'item de lista',
    texto: 'Texto\n\n- Item\n- `Código`',
    avisos: [{ linha: 4, mensagem: 'Código em linha não é aceito.' }],
  },
  {
    nome: 'célula de tabela',
    texto: '| A | B |\n| - | - |\n| x | `código` |',
    avisos: [{ linha: 3, mensagem: 'Código em linha não é aceito.' }],
  },
  {
    nome: 'título cinco',
    texto: '##### Título',
    avisos: [{ linha: 1, mensagem: 'Título acima do nível 4 não é aceito.' }],
  },
  {
    nome: 'título seis',
    texto: '###### Título',
    avisos: [{ linha: 1, mensagem: 'Título acima do nível 4 não é aceito.' }],
  },
  {
    nome: 'lista cinco',
    texto: '- A\n  - B\n    - C\n      - D\n        - E',
    avisos: [{ linha: 5, mensagem: 'Lista acima do 4º nível não é aceita.' }],
  },
];

export const CASOS_DE_ANINHAMENTO_EXCESSIVO = ['>'.repeat(100), '['.repeat(100)];
