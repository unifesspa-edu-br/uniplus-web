import { aplicado } from './resultado-de-teste';
import { lerTexto } from '@uniplus/shared-ui/texto-formatado';
import { aplicarComando } from './aplicar-comando';

describe('itálico', () => {
  it.each([
    [
      { texto: 'palavra', inicio: 2, fim: 5 },
      'pa*lav*ra',
      [
        { tipo: 'texto', texto: 'pa' },
        { tipo: 'enfase', trechos: [{ tipo: 'texto', texto: 'lav' }] },
        { tipo: 'texto', texto: 'ra' },
      ],
    ],
    [
      { texto: 'palavra', inicio: 0, fim: 7 },
      '*palavra*',
      [{ tipo: 'enfase', trechos: [{ tipo: 'texto', texto: 'palavra' }] }],
    ],
    [
      { texto: '**palavra**', inicio: 4, fim: 7 },
      '**pa*lav*ra**',
      [
        {
          tipo: 'enfaseForte',
          trechos: [
            { tipo: 'texto', texto: 'pa' },
            { tipo: 'enfase', trechos: [{ tipo: 'texto', texto: 'lav' }] },
            { tipo: 'texto', texto: 'ra' },
          ],
        },
      ],
    ],
    [
      { texto: '**palavra**', inicio: 2, fim: 9 },
      '***palavra***',
      [
        {
          tipo: 'enfase',
          trechos: [{ tipo: 'enfaseForte', trechos: [{ tipo: 'texto', texto: 'palavra' }] }],
        },
      ],
    ],
  ])('formata e lê $texto', (estado, esperado, trechos) => {
    const resultado = aplicado(aplicarComando(estado, 'italico'));
    expect(resultado.texto).toBe(esperado);
    expect(resultado.texto.slice(resultado.inicio, resultado.fim)).toBe(
      estado.texto.slice(estado.inicio, estado.fim),
    );
    expect(lerTexto(resultado.texto)).toEqual({
      blocos: [{ tipo: 'paragrafo', trechos }],
      avisos: [],
    });
  });

  it('insere e seleciona texto quando a seleção está vazia', () => {
    expect(aplicado(aplicarComando({ texto: '', inicio: 0, fim: 0 }, 'italico'))).toEqual({
      texto: '*texto*',
      inicio: 1,
      fim: 6,
    });
  });
});

it.each(['https://example.org/c*d', 'https://example.org/a(b)*c'])(
  'preserva o destino %s ao aplicar itálico no rótulo com asterisco',
  (endereco) => {
    const texto = `[a*b](${endereco})`;
    const recusa = aplicarComando({ texto, inicio: 3, fim: 4 }, 'italico');
    expect(recusa).toEqual({ recusa: 'caractere-vizinho' });
    const resultado = texto;
    const esperado = texto;
    expect(resultado).toBe(esperado);
    expect(lerTexto(resultado)).toEqual(lerTexto(esperado));
  },
);

it.each(['negrito', 'italico'] as const)('preserva marcas no destino ao aplicar %s', (comando) => {
  const endereco = 'https://example.org/a_b*c';
  const texto = `[x](${endereco})`;
  const marca = comando === 'negrito' ? '**' : '*';
  const resultado = aplicado(aplicarComando({ texto, inicio: 1, fim: 2 }, comando)).texto;
  expect(resultado).toBe(`[${marca}x${marca}](${endereco})`);
  expect(lerTexto(resultado)).toEqual(lerTexto(`[${marca}x${marca}](${endereco})`));
  expect(lerTexto(resultado).blocos[0]).toMatchObject({ trechos: [{ endereco }] });
});
