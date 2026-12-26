import { FormatoDeDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { pedeAssinatura } from './parte-do-arquivo';

describe('pedeAssinatura', () => {
  it.each([
    [FormatoDeDocumentoCodigo.PDF, true],
    [FormatoDeDocumentoCodigo.ODS, false],
  ])('pelo formato que a API informa (%s), e não pelo nome', (codigo, esperado) => {
    expect(pedeAssinatura({ formato: { codigo, rotulo: codigo } })).toBe(esperado);
  });
});
