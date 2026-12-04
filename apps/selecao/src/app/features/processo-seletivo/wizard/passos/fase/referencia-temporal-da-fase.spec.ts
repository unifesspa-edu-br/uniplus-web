import { ReferenciaTipoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { leituraDaReferenciaDaFase, referenciaNaForma } from './referencia-temporal-da-fase';

const FASE = 'fase-habilitacao';
const nomeDaFase = (tipoFaseId: string) => (tipoFaseId === FASE ? 'Habilitação' : null);

describe('referência da fase na forma escolhida', () => {
  const daFase = { tipo: ReferenciaTipoCodigo.INICIO_FASE, data: null, tipoFaseId: FASE };

  it('a data do processo tira a referência da fase', () => {
    expect(referenciaNaForma(daFase, '')).toBeNull();
  });

  it('mantém a fase entre início e fim, e a descarta nas outras formas', () => {
    expect(referenciaNaForma(daFase, ReferenciaTipoCodigo.FIM_FASE)?.tipoFaseId).toBe(FASE);
    expect(referenciaNaForma(daFase, ReferenciaTipoCodigo.FIM_INSCRICAO)).toEqual({
      tipo: ReferenciaTipoCodigo.FIM_INSCRICAO,
      data: null,
      tipoFaseId: null,
    });
  });

  it('a data específica nasce sem data e mantém a que já havia', () => {
    expect(referenciaNaForma(null, ReferenciaTipoCodigo.DATA_ESPECIFICA)?.data).toBeNull();
    const comData = {
      tipo: ReferenciaTipoCodigo.DATA_ESPECIFICA,
      data: '2027-01-10',
      tipoFaseId: null,
    };
    expect(referenciaNaForma(comData, ReferenciaTipoCodigo.DATA_ESPECIFICA)?.data).toBe(
      '2027-01-10',
    );
  });
});

describe('leitura da referência da fase', () => {
  it.each([
    [null, 'Usa a data de referência do processo'],
    [{ tipo: 'FIM_INSCRICAO', data: null, tipoFaseId: null }, 'Fim das inscrições'],
    [{ tipo: 'FIM_FASE', data: null, tipoFaseId: FASE }, 'Fim de uma fase: Habilitação'],
    [
      { tipo: 'INICIO_FASE', data: null, tipoFaseId: null },
      'Início de uma fase: fase não informada',
    ],
    [
      { tipo: 'INICIO_FASE', data: null, tipoFaseId: 'outra' },
      'Início de uma fase: fase que não está no cronograma',
    ],
    [
      { tipo: 'DATA_ESPECIFICA', data: '2027-01-10', tipoFaseId: null },
      'Uma data específica: 10/01/2027',
    ],
    [
      { tipo: 'DATA_ESPECIFICA', data: null, tipoFaseId: null },
      'Uma data específica: data não informada',
    ],
    [{ tipo: 'NOVA_FORMA', data: null, tipoFaseId: null }, 'NOVA_FORMA'],
  ])('%j se lê "%s"', (referencia, esperada) => {
    expect(leituraDaReferenciaDaFase(referencia, nomeDaFase)).toBe(esperada);
  });
});
