import { ehRecusa, type Recusa } from './motivo-da-recusa';
import type { EstadoDeEdicao } from './aplicar-comando';
import { aplicado } from './resultado-de-teste';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando } from './aplicar-comando';
import { insercaoVisivelPreservada, textoPreservado } from './texto-preservado';

const casos = [
  ['a*(b)*c', '(b)', 'italico', 'a*(b)*c'],
  ['a**(b)**c', '(b)', 'negrito', 'a**(b)**c'],
  ['`a\n*x*`', 'x', 'italico', '`a\n*x*`'],
  ['``a\n**x**``', 'x', 'negrito', '``a\n**x**``'],
  ['**a \\* b**', 'b', 'negrito', 'a \\* b'],
  ['**a ![x](url) b**', 'b', 'negrito', 'a ![x](url) b'],
  ['**a | b**', 'b', 'negrito', 'a | b'],
  ['\\\\**b**', 'b', 'negrito', '\\\\b'],
  ['*a\nb*', 'a\nb', 'italico', 'a\nb'],
] as const;

it.each(casos)('corrige a marca em %s', (texto, selecao, comando, esperado) => {
  const inicio = texto.indexOf(selecao);
  const resultado = aplicarComando({ texto, inicio, fim: inicio + selecao.length }, comando);
  if (ehRecusa(resultado)) {
    expect(resultado.recusa).toBe(texto.startsWith('`') ? 'corta-formatacao' : 'caractere-vizinho');
    expect(esperado).toBe(texto);
    return;
  }
  expect(resultado.texto).toBe(esperado);
  expect(textoPreservado(texto, resultado.texto)).toBe(true);
});

it.each(['[a*b](https://example.org) c*d', '`a*b`', '\\*', 'a * b', 'a*(b)*c'])(
  'preserva o conteúdo de %s',
  (texto) => {
    for (const comando of ['italico', 'negrito'] as const) {
      const resultado = aplicarComando({ texto, inicio: 0, fim: texto.length }, comando);
      if (ehRecusa(resultado))
        expect(resultado.recusa).toBe(texto === '\\*' ? 'corta-formatacao' : 'mudaria-o-texto');
      else expect(textoPreservado(texto, resultado.texto)).toBe(true);
    }
  },
);

it.each([
  ['[x](https://a.org)', '[x](https://b.org)'],
  ['`x`', '`y`'],
  ['![x](url)', '![y](url)'],
  ['x', 'x*'],
])('detecta alteração do conteúdo em %s', (antes, depois) => {
  expect(textoPreservado(antes, depois)).toBe(false);
});

it('ignora apenas a ênfase nos trechos visíveis', () => {
  expect(textoPreservado('[x](https://a.org)', '[**x**](https://a.org)')).toBe(true);
});

it.each([
  ['italico', '*'],
  ['negrito', '**'],
] as const)('insere texto padrão para %s com seleção vazia', (comando, marca) => {
  const resultado = aplicado(aplicarComando({ texto: 'antes depois', inicio: 6, fim: 6 }, comando));
  expect(resultado).toEqual({
    texto: `antes ${marca}texto${marca}depois`,
    inicio: 6 + marca.length,
    fim: 11 + marca.length,
  });
});

it('recusa inserção dentro de marca desbalanceada que altera o texto visível', () => {
  const estado = { texto: '**palavra*', inicio: 5, fim: 5 };
  expect(aplicarComando(estado, 'negrito')).toEqual({ recusa: 'mudaria-o-texto' });
});

it.each(['italico', 'negrito'] as const)(
  'insere texto padrão entre palavras, no fim e em linha vazia para %s',
  (comando) => {
    const marca = comando === 'negrito' ? '**' : '*';
    for (const [texto, inicio] of [
      ['a b', 2],
      ['parágrafo', 9],
      ['', 0],
    ] as const) {
      expect(aplicado(aplicarComando({ texto, inicio, fim: inicio }, comando)).texto).toBe(
        texto.slice(0, inicio) + marca + 'texto' + marca + texto.slice(inicio),
      );
    }
  },
);

it.each([
  ['italico', '*'],
  ['negrito', '**'],
] as const)(
  'recusa inserção entre parágrafos que mudaria o texto visível para %s',
  (comando, marca) => {
    const estado = { texto: 'a\n\nb', inicio: 2, fim: 2 };
    const resultado = aplicarComando(estado, comando);
    expect(resultado).toEqual({ recusa: 'mudaria-o-texto' });
    expect(lerTexto(estado.texto)).toEqual(lerTexto(estado.texto));
    expect(lerTexto(`a\n${marca}texto${marca}\nb`).blocos).toMatchObject([
      {
        tipo: 'paragrafo',
        trechos: [{ texto: 'a' }, { texto: ' ' }, {}, { texto: ' ' }, { texto: 'b' }],
      },
    ]);
    expect(lerTexto(estado.texto).blocos).toHaveLength(2);
  },
);

it.each(['palavra', '- palavra', '# palavra', '| palavra |'])(
  'preserva o conteúdo ao inserir dentro de palavra em %s',
  (texto) => {
    const inicio = texto.indexOf('palavra') + 3;
    for (const comando of ['italico', 'negrito'] as const) {
      const estado = { texto, inicio, fim: inicio };
      const resultado = aplicarComando(estado, comando);
      if (ehRecusa(resultado)) {
        expect(resultado.recusa).toBe('mudaria-o-texto');
      } else if (resultado.texto !== texto) {
        const marca = comando === 'negrito' ? '**' : '*';
        expect(resultado.texto).toBe(
          texto.slice(0, inicio) + marca + 'texto' + marca + texto.slice(inicio),
        );
        expect(insercaoVisivelPreservada(texto, resultado.texto, inicio + marca.length)).toBe(true);
      } else expect(resultado).toEqual(estado);
    }
  },
);

it.each(['italico', 'negrito'] as const)(
  'recusa seleção não vazia composta por espaços ou tabs em %s',
  (comando) => {
    for (const [texto, inicio, fim] of [
      ['| a |\n| - |\n| b |   |', 17, 20],
      ['a   b', 1, 4],
      ['a \t b', 1, 4],
    ] as const) {
      const estado = { texto, inicio, fim };
      expect(aplicarComando(estado, comando)).toEqual({ recusa: 'sem-conteudo' });
    }
  },
);

it.each(['[a](https://a.org)', '![a](https://a.org)', '`a`'])(
  'alterna negrito ao redor de %s inteiro com texto adjacente',
  (segmento) => {
    const texto = `${segmento} b`;
    const formatado = `**${texto}**`;
    expect(aplicado(aplicarComando({ texto, inicio: 0, fim: texto.length }, 'negrito')).texto).toBe(
      formatado,
    );
    expect(
      aplicado(aplicarComando({ texto: formatado, inicio: 0, fim: formatado.length }, 'negrito'))
        .texto,
    ).toBe(texto);
    const estado = { texto, inicio: 0, fim: segmento.length - 1 };
    expect(aplicarComando(estado, 'negrito')).toEqual({ recusa: 'corta-formatacao' });
    const inicioCortado = { texto, inicio: segmento.length - 1, fim: texto.length };
    expect(aplicarComando(inicioCortado, 'negrito')).toEqual({ recusa: 'corta-formatacao' });
  },
);

function semMarcasAlteradas(antes: string, depois: string): [string, string] {
  let i = 0;
  let j = 0;
  let original = '';
  let resultado = '';
  while (i < antes.length || j < depois.length) {
    if (i < antes.length && j < depois.length && antes[i] === depois[j]) {
      original += antes[i++];
      resultado += depois[j++];
    } else if (antes[i] === '*') i++;
    else if (depois[j] === '*') j++;
    else {
      original += antes.slice(i);
      resultado += depois.slice(j);
      break;
    }
  }
  return [original, resultado];
}

const entradas = [
  'abc',
  '**palavra*',
  '*a**b',
  'a*b**c',
  '*a*',
  '**a**',
  'a * b',
  'a*(b)*c',
  'a**(b)**c',
  'x*y',
  '***a***',
  '[a](url)',
  '[a*b](url)',
  '[a](x*y)',
  '[a](https://x.y)',
  '[*a*](url)',
  '`a*b`',
  '``a`b``',
  '`a\n*b*`',
  '``a\n**b**``',
  '`a` b',
  '![a](url)',
  '![a*b](url)',
  '**a ![x](u) b**',
  '\\*',
  '\\\\*a*',
  '**a \\* b**',
  '\\[x]',
  'a\\|b',
  '- [a](u)',
  '# [a](u)',
  '| [a](u) |',
  '> [!INFORMACAO]\n> [a](u)',
  '- a',
  '# a',
  '> a',
  '1. a',
  '## a\nb',
  '- a\n- b',
  '> a\n> b',
  '| a | b |\n| - | - |\n| c | d |',
  '| a | b |',
  'a | b',
  'a\nb',
  '*a\nb*',
  '**a\nb**',
  'a\n\nb',
  'a*b\n\nc*d',
  '- a*b\n- c*d',
  '| a*b | c*d |',
  '[a](u)\nb',
  'a `x` b',
  'a ![x](u) b',
  '*a | b*',
  '\\**a**',
];

it.each(['a*b\n\nc*d', '- a*b\n- c*d'])(
  'recusa inserir marca quando mudaria a leitura do asterisco existente em %s',
  (texto) => {
    const inicio = texto.indexOf('b') + 1;
    const estado = { texto, inicio, fim: inicio };
    const resultado = aplicarComando(estado, 'italico');
    expect(resultado).toEqual({ recusa: 'mudaria-o-texto' });
    expect(lerTexto(estado.texto)).toEqual(lerTexto(texto));
  },
);

it('preserva o conteúdo em todas as seleções e comandos', () => {
  for (const texto of entradas) {
    for (let inicio = 0; inicio <= texto.length; inicio++) {
      for (let fim = inicio; fim <= texto.length; fim++) {
        for (const comando of ['italico', 'negrito'] as const) {
          const resultado = aplicarComando({ texto, inicio, fim }, comando);
          verificarPreservacao({ texto, inicio, fim }, resultado, comando);
        }
      }
    }
  }
}, 120_000);

function verificarPreservacao(
  estado: { texto: string; inicio: number; fim: number },
  resultado: EstadoDeEdicao | Recusa,
  comando: string,
): void {
  if (ehRecusa(resultado)) {
    expect(['sem-conteudo', 'corta-formatacao', 'caractere-vizinho', 'mudaria-o-texto']).toContain(
      resultado.recusa,
    );
    return;
  }
  if (resultado.texto === estado.texto) {
    expect(resultado).toEqual(estado);
    return;
  }
  const marca = comando === 'italico' ? '*' : '**';
  const padrao = estado.texto.slice(0, estado.inicio) + marca + 'texto' + marca;
  if (
    estado.inicio === estado.fim &&
    resultado.texto === padrao + estado.texto.slice(estado.inicio)
  ) {
    expect(
      insercaoVisivelPreservada(estado.texto, resultado.texto, estado.inicio + marca.length),
    ).toBe(true);
    return;
  }
  expect(resultado.texto).not.toBe(estado.texto);
  const [original, semMarcas] = semMarcasAlteradas(estado.texto, resultado.texto);
  expect(semMarcas, JSON.stringify({ estado, comando, resultado })).toBe(original);
}
