import { describe, expect, it } from 'vitest';
import { causasDaPendenciaRequest } from './causas-da-pendencia.request';

describe('causasDaPendenciaRequest', () => {
  it('pede o vocabulário das causas ao módulo de Seleção', () => {
    expect(causasDaPendenciaRequest('http://api').url).toBe(
      'http://api/api/selecao/vocabularios/causas-pendencia-calculo',
    );
  });
});
