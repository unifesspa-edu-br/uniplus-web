import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { CICLO_NOVO_NAO_DECLARADO, recusaSoDaListaDeCiclosNovos } from './recusa-de-ciclo-novo';

const problema: ProblemDetails = {
  type: 'about:blank',
  traceId: '',
  title: 'Confira',
  status: 422,
  code: CICLO_NOVO_NAO_DECLARADO,
};

describe('recusa somente da lista de ciclos novos', () => {
  it.each([
    [[], true],
    [[{ field: 'ciclosNovos', code: CICLO_NOVO_NAO_DECLARADO, message: 'Confira' }], true],
    [[{ field: 'ciclosNovos[0]', code: CICLO_NOVO_NAO_DECLARADO, message: 'Confira' }], false],
    [
      [
        { field: 'ciclosNovos', code: CICLO_NOVO_NAO_DECLARADO, message: 'Confira' },
        { field: 'motivo', code: 'motivo', message: 'Confira' },
      ],
      false,
    ],
  ])('classifica os erros %j como %s', (errors, esperado) => {
    expect(recusaSoDaListaDeCiclosNovos({ ...problema, errors })).toBe(esperado);
  });
});
