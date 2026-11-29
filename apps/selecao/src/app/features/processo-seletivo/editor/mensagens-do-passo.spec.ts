import { describe, expect, it } from 'vitest';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { falhaAoConcluir } from './mensagens-do-passo';

describe('falhaAoConcluir', () => {
  it('preserva o título da recusa da API', () => {
    const erro = {
      ok: false,
      problem: {
        type: 'about:blank',
        title: 'Recusa da API',
        status: 503,
        code: 'uniplus.recusa',
        traceId: '',
      },
    };
    expect(falhaAoConcluir(erro).messages).toEqual(['Recusa da API']);
  });

  it('usa a mensagem padrão quando não há resposta da API', () => {
    expect(falhaAoConcluir(new Error()).messages).toEqual([
      new ProblemI18nService().semResposta().title,
    ]);
  });
});
