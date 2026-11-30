import { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { classificarFalha } from './falha-do-calendario';

const problema = (
  status: number,
  code: string,
  extra: Partial<ProblemDetails> = {},
): ProblemDetails => ({
  type: 'about:blank',
  title: 'Falha',
  status,
  code,
  traceId: '',
  ...extra,
});

describe('classificação da falha ao gravar o calendário', () => {
  const DUPLICADA = 'uniplus.configuracao.calendario_dias_uteis.data_duplicada_no_calendario';

  it('a duplicidade da data vale em qualquer status, com ou sem campo', () => {
    const comCampo = problema(409, DUPLICADA, {
      errors: [{ field: 'diasNaoUteis[1]', code: DUPLICADA, message: 'x' }],
    });

    expect(classificarFalha(problema(422, DUPLICADA)).dataDuplicada).toBe(true);
    expect(classificarFalha(comCampo).dataDuplicada).toBe(true);
  });

  it('uma recusa sem tratamento próprio não é duplicidade da data', () => {
    const falha = classificarFalha(
      problema(422, 'uniplus.configuracao.calendario_dias_uteis.descricao_obrigatoria'),
    );

    expect(falha).toEqual({ dataDuplicada: false, doServidor: false });
  });

  it('a falha do servidor pede o toast', () => {
    expect(classificarFalha(problema(500, 'uniplus.internal.unexpected'))).toEqual({
      dataDuplicada: false,
      doServidor: true,
    });
  });
});
