import { TipoDaReferenciaTemporal } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { referenciaComValores } from './coleta.edicao';

const atual = { tipo: TipoDaReferenciaTemporal.FIM_INSCRICAO, tipoRotulo: 'Fim das inscrições' };
const valores = { tipo: TipoDaReferenciaTemporal.FIM_INSCRICAO, data: '', faseChave: '' };

describe('rótulo da referência temporal', () => {
  it('retira o rótulo quando o tipo muda', () => {
    expect(
      referenciaComValores(atual, { ...valores, tipo: TipoDaReferenciaTemporal.DATA_ESPECIFICA }),
    ).toEqual({ tipo: TipoDaReferenciaTemporal.DATA_ESPECIFICA });
  });

  it('mantém o rótulo quando o tipo não muda', () => {
    expect(referenciaComValores(atual, valores)).toEqual(atual);
  });

  it('retira tipo e rótulo quando a escolha fica vazia', () => {
    expect(referenciaComValores(atual, { ...valores, tipo: '' })).toEqual({});
  });

  it('mantém a ausência do tipo quando a escolha já estava vazia', () => {
    expect(referenciaComValores(undefined, { ...valores, tipo: '' })).toEqual({});
  });
});
