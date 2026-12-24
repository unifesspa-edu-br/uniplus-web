import { describe, expect, it } from 'vitest';
import { situacoesNoCursoRequest } from './situacoes-no-curso.request';

describe('situacoesNoCursoRequest', () => {
  it('pede o vocabulário das situações ao módulo de Seleção', () => {
    expect(situacoesNoCursoRequest('http://api').url).toBe(
      'http://api/api/selecao/vocabularios/situacoes-no-curso',
    );
  });
});
