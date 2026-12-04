// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lerTexto } from './ler-texto';
import { CASOS_DE_RECUSA } from './casos-da-leitura';

describe('leitura: recusas-e-seguranca', () => {
  it.each(CASOS_DE_RECUSA)('aponta $nome', ({ texto, avisos }) => {
    expect(lerTexto(texto).avisos).toEqual(avisos);
  });
  it.each([
    '<script>alert(1)</script>',
    '<img onerror="x">',
    '<b>texto</b>',
    '![alternativo](https://exemplo.org)',
    '`código`',
    '~~tachado~~',
    '```\ncódigo\n```',
    '##### título',
    '> [!PERIGO]\n> texto',
    '> [!ATENÇÃO]\n> texto',
  ])('avisa sobre %s', (texto) => {
    expect(lerTexto(texto).avisos.length).toBeGreaterThan(0);
  });

  it.each(['- > [!ATENCAO]\n  > Conteúdo', '> > [!ATENCAO]\n> > Conteúdo'])(
    'recusa destaque aninhado em %s',
    (texto) => {
      const resultado = lerTexto(texto);
      expect(
        resultado.avisos.some(
          (aviso) => aviso.mensagem === 'Destaque só pode ficar no nível de cima do texto, fora de lista, citação ou outro destaque.',
        ),
      ).toBe(true);
      expect(JSON.stringify(resultado.blocos)).toContain('[!ATENCAO]');
      expect(JSON.stringify(resultado.blocos)).toContain('paragrafo');
    },
  );

  it('preserva conteúdo recusado e acumula avisos na ordem das linhas', () => {
    const resultado = lerTexto(
      '<b>Texto</b>\n\n![Alternativa](https://exemplo.org/a.png)\n\n`código`',
    );
    expect(JSON.stringify(resultado.blocos)).toContain('<b>Texto</b>');
    expect(JSON.stringify(resultado.blocos)).toContain('Alternativa https://exemplo.org/a.png');
    expect(JSON.stringify(resultado.blocos)).toContain('código');
    expect(resultado.avisos.map((aviso) => aviso.linha)).toEqual([1, 1, 3, 5]);
  });
  it('acumula HTML de bloco e recusas mesmo no conteúdo do bloco', () => {
    const resultado = lerTexto(
      '<div>\n`código`\n![figura](https://exemplo.org/a.png)\n</div>\n\n~~riscado~~',
    );
    expect(resultado.avisos).toEqual([
      { linha: 1, mensagem: 'HTML escrito no texto não é aceito.' },
      { linha: 2, mensagem: 'Código, entre crases, cercado ou recuado em quatro espaços, não é aceito.' },
      { linha: 3, mensagem: 'Imagem não é aceita.' },
      { linha: 6, mensagem: 'Texto riscado não é aceito.' },
    ]);
    expect(JSON.stringify(resultado.blocos)).toContain('<div>');
    expect(JSON.stringify(resultado.blocos)).toContain('figura https://exemplo.org/a.png');
  });

  it('conserva texto de código, imagem e tachado sem formatação', () => {
    const resultado = lerTexto(
      '`código` ~~riscado~~ ![figura](https://exemplo.org/a.png)\n\n```\nbloco\n```',
    );
    expect(resultado.blocos).toEqual([
      {
        tipo: 'paragrafo',
        trechos: [
          { tipo: 'naoAceito', texto: 'código' },
          { tipo: 'texto', texto: ' ' },
          { tipo: 'naoAceito', texto: 'riscado' },
          { tipo: 'texto', texto: ' ' },
          { tipo: 'naoAceito', texto: 'figura https://exemplo.org/a.png' },
        ],
      },
      { tipo: 'naoAceito', texto: 'bloco\n' },
    ]);
  });
  it('transforma o quinto nível em parágrafo e conserva os quatro anteriores', () => {
    const resultado = lerTexto('- A\n  - B\n    - C\n      - D\n        - E');
    const texto = JSON.stringify(resultado.blocos);
    expect(texto.match(/"tipo":"lista"/g)).toHaveLength(4);
    expect(texto).toContain('"tipo":"paragrafo","trechos":[{"tipo":"texto","texto":"E"}]');
  });

  it('avisa citação externa e destaque aninhado na linha correta', () => {
    const resultado = lerTexto('> > [!ERRO]\n> > Conteúdo');
    expect(resultado.avisos).toEqual([
      { linha: 1, mensagem: 'Citação não é aceita; use um dos destaques.' },
      { linha: 1, mensagem: 'Destaque só pode ficar no nível de cima do texto, fora de lista, citação ou outro destaque.' },
    ]);
  });
  it('recusa endereço de link por referência', () => {
    expect(lerTexto('[x][a]\n\n[a]: caminho').avisos).toEqual([
      { linha: 1, mensagem: 'Link só pode levar a endereço http, https ou mailto.' },
    ]);
  });

  it('ordena HTML e outras recusas na mesma linha', () => {
    expect(lerTexto('`um` <b>texto</b> ~~dois~~').avisos).toEqual([
      { linha: 1, mensagem: 'Código, entre crases, cercado ou recuado em quatro espaços, não é aceito.' },
      { linha: 1, mensagem: 'HTML escrito no texto não é aceito.' },
      { linha: 1, mensagem: 'HTML escrito no texto não é aceito.' },
      { linha: 1, mensagem: 'Texto riscado não é aceito.' },
    ]);
  });
});
