import { describe, expect, it } from 'vitest';
import { normalizarLinhasDoQuadro } from './normalizar-linhas-do-quadro';

describe('normalizarLinhasDoQuadro', () => {
  it('preenche destinos ausentes e preserva destinos informados', () => {
    expect(
      normalizarLinhasDoQuadro([
        { modalidadeCodigo: 'A' },
        { modalidadeCodigo: 'B', destinos: ['A'] },
      ]),
    ).toEqual([
      { modalidadeCodigo: 'A', destinos: [] },
      { modalidadeCodigo: 'B', destinos: ['A'] },
    ]);
  });
  it('mantém uma lista vazia', () => {
    expect(normalizarLinhasDoQuadro([])).toEqual([]);
  });
});
