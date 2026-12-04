import { TipoDaReferenciaTemporal } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { umCronogramaCompleto } from '../cronograma.testing';
import { definirReferenciaTemporalDaFase, naFase } from './fases-do-cronograma.edicao';

describe('na fase', () => {
  it('edita só a fase da chave', () => {
    const documento = umCronogramaCompleto();
    const editado = naFase(documento, 'resultado', (fase) => ({
      ...fase,
      tipoFaseCodigo: 'AVALIACAO',
    }));
    const fases = documento.cronograma?.fases ?? [];
    expect(editado).toEqual({
      ...documento,
      cronograma: {
        ...documento.cronograma,
        fases: [fases[0], fases[1], { ...fases[2], tipoFaseCodigo: 'AVALIACAO' }],
      },
    });
  });

  it('não muda nada quando a chave não existe', () => {
    const documento = umCronogramaCompleto();

    expect(naFase(documento, 'inexistente', (fase) => fase)).toBe(documento);
  });
});

describe('data de referência dos dados da fase', () => {
  const faseDa = (documento: ReturnType<typeof umCronogramaCompleto>, chave: string) =>
    documento.cronograma?.fases?.find((fase) => fase.chave === chave);

  it('declara o início de uma fase, citada pela chave', () => {
    const editado = definirReferenciaTemporalDaFase(umCronogramaCompleto(), 'resultado', {
      tipo: TipoDaReferenciaTemporal.INICIO_FASE,
      data: '',
      faseChave: 'resultado',
    });

    expect(faseDa(editado, 'resultado')?.referenciaTemporalDosDados).toEqual({
      tipo: TipoDaReferenciaTemporal.INICIO_FASE,
      faseChave: 'resultado',
    });
  });

  it('troca a forma sem perder o que a pessoa não tocou e descarta o rótulo antigo', () => {
    const lido = definirReferenciaTemporalDaFase(umCronogramaCompleto(), 'resultado', {
      tipo: TipoDaReferenciaTemporal.DATA_ESPECIFICA,
      data: '2027-03-15',
      faseChave: '',
    });
    const comRotulo = naFase(lido, 'resultado', (fase) => ({
      ...fase,
      referenciaTemporalDosDados: { ...fase.referenciaTemporalDosDados, tipoRotulo: 'Data' },
    }));

    const editado = definirReferenciaTemporalDaFase(comRotulo, 'resultado', {
      tipo: TipoDaReferenciaTemporal.DATA_ESPECIFICA,
      data: '2027-03-20',
      faseChave: '',
    });

    expect(faseDa(editado, 'resultado')?.referenciaTemporalDosDados).toEqual({
      tipo: TipoDaReferenciaTemporal.DATA_ESPECIFICA,
      tipoRotulo: 'Data',
      data: '2027-03-20',
    });
  });

  it('retira o rótulo anterior ao trocar o tipo da referência', () => {
    const documento = naFase(umCronogramaCompleto(), 'resultado', (fase) => ({
      ...fase,
      referenciaTemporalDosDados: {
        tipo: TipoDaReferenciaTemporal.FIM_INSCRICAO,
        tipoRotulo: 'Fim',
      },
    }));
    const editado = definirReferenciaTemporalDaFase(documento, 'resultado', {
      tipo: TipoDaReferenciaTemporal.DATA_ESPECIFICA,
      data: '',
      faseChave: '',
    });
    expect(faseDa(editado, 'resultado')?.referenciaTemporalDosDados).toEqual({
      tipo: TipoDaReferenciaTemporal.DATA_ESPECIFICA,
    });
  });

  it('volta a usar a data do processo e não toca as outras fases', () => {
    const documento = definirReferenciaTemporalDaFase(umCronogramaCompleto(), 'resultado', {
      tipo: TipoDaReferenciaTemporal.FIM_INSCRICAO,
      data: '',
      faseChave: '',
    });

    const editado = definirReferenciaTemporalDaFase(documento, 'resultado', null);

    expect(editado).toEqual(umCronogramaCompleto());
  });

  it('a edição de outra parte da fase preserva a data dela', () => {
    const documento = definirReferenciaTemporalDaFase(umCronogramaCompleto(), 'resultado', {
      tipo: TipoDaReferenciaTemporal.FIM_FASE,
      data: '',
      faseChave: 'resultado',
    });

    const editado = naFase(documento, 'resultado', (fase) => ({
      ...fase,
      fim: '2027-04-01T18:00',
    }));

    expect(faseDa(editado, 'resultado')?.referenciaTemporalDosDados).toEqual({
      tipo: TipoDaReferenciaTemporal.FIM_FASE,
      faseChave: 'resultado',
    });
  });
});
