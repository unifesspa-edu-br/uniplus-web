import type { ProblemDetails } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { separarRecusaSemCalculo } from './recusa-sem-calculo';

const PREFIXO = 'uniplus.selecao.classificacao.';
const EXIGIDA = `${PREFIXO}publicacao_sem_calculo_nao_confirmada`;
const RAZAO = { code: `${PREFIXO}regra_sem_calculo`, message: 'O sistema não calcula a regra.' };
const OUTRA = { code: 'uniplus.selecao.outra', field: 'numero', message: 'Número inválido.' };

function problema(code: string, errors?: ProblemDetails['errors']): ProblemDetails {
  return { type: 'about:blank', title: 'Recusa', status: 422, code, traceId: 't', errors };
}

describe('separarRecusaSemCalculo', () => {
  it('reconhece o código na raiz, sem causas', () => {
    expect(separarRecusaSemCalculo(problema(EXIGIDA))?.razoes).toEqual([]);
  });

  it('reconhece o código entre as causas e separa só as razões', () => {
    const exigida = {
      code: EXIGIDA,
      field: 'publicacaoSemCalculoConfirmada',
      message: 'Confirme.',
    };

    const recusa = separarRecusaSemCalculo(problema(OUTRA.code, [OUTRA, exigida, RAZAO]));

    expect(recusa?.razoes).toEqual([RAZAO.message]);
    expect(recusa?.restante.errors).toEqual([OUTRA, exigida]);
  });

  it('não pede confirmação em outra recusa', () => {
    expect(separarRecusaSemCalculo(problema(OUTRA.code, [OUTRA, RAZAO]))).toBeNull();
  });
});
