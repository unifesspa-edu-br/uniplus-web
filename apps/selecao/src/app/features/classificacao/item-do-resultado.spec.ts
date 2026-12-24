import type { ProdutoPrevistoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { nomeDoItemDoResultado } from './item-do-resultado';

function item(papel: string, ciclo = 1): ProdutoPrevistoDto {
  return {
    tipoNome: 'Resultado preliminar',
    papel: { codigo: 'PRELIMINAR', rotulo: papel },
    ciclo,
  } as ProdutoPrevistoDto;
}

describe('nomeDoItemDoResultado', () => {
  it('não repete o papel que o nome do item já diz', () => {
    expect(nomeDoItemDoResultado(item('Preliminar'))).toBe('Resultado preliminar');
    expect(nomeDoItemDoResultado(item('Definitivo'))).toBe('Resultado preliminar — Definitivo');
  });

  it('diz de qual publicação se trata só depois da primeira', () => {
    expect(nomeDoItemDoResultado(item('Preliminar', 2))).toBe(
      'Resultado preliminar (2ª publicação do item)',
    );
  });
});
