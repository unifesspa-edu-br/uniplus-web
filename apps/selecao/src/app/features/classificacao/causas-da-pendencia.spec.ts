import { CausaDaPendenciaDoCalculoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import {
  CAUSAS_DA_PENDENCIA,
  causaDaRecusaDoCalculo,
  causaDoEndereco,
} from './causas-da-pendencia';

const CAUSAS = Object.values(CausaDaPendenciaDoCalculoCodigo);

describe('causas da pendência do cálculo', () => {
  it.each(CAUSAS)('aceita %s no endereço e volta a ela pelo código da recusa', (causa) => {
    expect(causaDoEndereco(causa)).toBe(causa);
    expect(causaDaRecusaDoCalculo(CAUSAS_DA_PENDENCIA[causa].codigoDaRecusa)).toBe(causa);
  });

  it.each([null, undefined, '', 'SEM_CURSO_DA_LISTA_DE_ESPERA', 'sem_modalidade'])(
    'não reconhece %s como causa',
    (valor) => {
      expect(causaDoEndereco(valor)).toBeNull();
    },
  );

  it('não dá lista à recusa que não é de pendência de inscrição', () => {
    expect(causaDaRecusaDoCalculo('uniplus.selecao.processo_seletivo.nao_encontrado')).toBeNull();
  });
});
