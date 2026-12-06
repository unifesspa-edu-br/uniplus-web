import { describe, expect, it, vi } from 'vitest';
import { ProblemI18nService } from './problem-i18n.service';
import { mockProblemDetails } from './api-result.testing';
import { tituloDaFalha } from './titulo-da-falha';

describe('tituloDaFalha', () => {
  it.each([400, 500])('retorna o título e notifica somente falhas de servidor (%i)', (status) => {
    const problema = mockProblemDetails({ status, title: 'Recusa da API' });
    const problemas = new ProblemI18nService();
    const notificacoes = { errorFromProblem: vi.fn() };
    const titulo = tituloDaFalha(problema, problemas, notificacoes);
    expect(titulo).toBe(problemas.resolve(problema).title);
    if (status === 500)
      expect(notificacoes.errorFromProblem).toHaveBeenCalledWith(problema, { title: titulo });
    else expect(notificacoes.errorFromProblem).not.toHaveBeenCalled();
  });
});
