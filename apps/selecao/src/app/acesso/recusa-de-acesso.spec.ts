import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { ehImpedimentoPorInscricao, ehRecusaDeAcesso } from './recusa-de-acesso';

function problema(status: number, code = 'uniplus.teste.recusa'): ProblemDetails {
  return { type: '', title: 'Recusa.', status, code, traceId: '' };
}

describe('recusa de acesso', () => {
  it.each([
    [403, true],
    [404, true],
    [401, false],
    [409, false],
    [422, false],
    [500, false],
  ])('a resposta %i recusa o acesso: %s', (status, recusa) => {
    expect(ehRecusaDeAcesso(problema(status))).toBe(recusa);
  });

  it('sem problema, não há recusa', () => {
    expect(ehRecusaDeAcesso(null)).toBe(false);
  });

  it.each([
    ['uniplus.auth.impedido_por_inscricao_no_processo', true],
    ['uniplus.auth.sem_permissao', false],
  ])('o código %s é o impedimento por inscrição: %s', (code, impedimento) => {
    expect(ehImpedimentoPorInscricao(problema(403, code))).toBe(impedimento);
  });
});
