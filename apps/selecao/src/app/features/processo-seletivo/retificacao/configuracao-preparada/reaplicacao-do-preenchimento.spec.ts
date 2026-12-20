import { describe, expect, it } from 'vitest';
import { documentoSemNada } from '../../wizard/documento/exemplos.testing';
import { prepararEdicoes } from '../troca-de-base-da-retificacao';
import { reaplicarPreenchimento } from './reaplicacao-do-preenchimento';

describe('reaplicação do preenchimento das vagas', () => {
  const base = { ...documentoSemNada(), ordemDeRemanejamento: {} };
  const editado = { ...base, preenchimentoDasVagas: { ordemDeOcupacao: ['AC'] } };

  it('preserva a nova base sem edição, inclusive a ordem anterior', () => {
    const nova = { ...base, preenchimentoDasVagas: { ordemDeOcupacao: ['B'] } };
    for (const edicao of [null, base, { ...base }]) {
      const resultado = reaplicarPreenchimento(base, nova, edicao);
      expect(resultado.descartado).toBe(false);
      expect(resultado.aplicar(nova)).toBe(nova);
    }
    expect(reaplicarPreenchimento(undefined, nova, editado).aplicar(nova)).toBe(nova);
  });

  it('reaplica a edição e retira a ordem anterior quando a base não mudou', () => {
    const resultado = prepararEdicoes(base, { ...base }, editado);
    const documento = resultado.aplicar({ ...base });
    expect(resultado.conflitos).toEqual([]);
    expect(resultado.preenchimentoDescartado).toBe(false);
    expect(documento.preenchimentoDasVagas).toEqual(editado.preenchimentoDasVagas);
    expect(documento).not.toHaveProperty('ordemDeRemanejamento');
  });

  it('mantém a versão publicada e avisa quando ambas alteraram o bloco', () => {
    const nova = { ...base, preenchimentoDasVagas: { ordemDeOcupacao: ['B'] } };
    const resultado = prepararEdicoes(base, nova, editado);
    expect(resultado.aplicar(nova)).toEqual(nova);
    expect(resultado.conflitos).toEqual([]);
    expect(resultado.preenchimentoDescartado).toBe(true);
  });
});
