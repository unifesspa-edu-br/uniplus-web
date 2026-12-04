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
    const resultado = aplicarComando(estado, 'italico');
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
    expect(aplicarComando({ texto: '', inicio: 0, fim: 0 }, 'italico')).toEqual({
      texto: '*texto*',
      inicio: 1,
      fim: 6,
    });
  });
});
