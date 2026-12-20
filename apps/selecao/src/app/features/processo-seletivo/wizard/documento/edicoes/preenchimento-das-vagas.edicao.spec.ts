import { describe, expect, it } from 'vitest';
import { documentoSemNada } from '../exemplos.testing';
import {
  definirPreenchimentoDasVagas,
  preenchimentoDoDocumento,
} from './preenchimento-das-vagas.edicao';

describe('preenchimento das vagas no documento', () => {
  it.each(['PSR', 'Medicina'])('declara o bloco e retira a ordem anterior em %s', () => {
    const documento = {
      ...documentoSemNada(),
      ordemDeRemanejamento: {},
      identificacao: { nome: 'Seleção' },
    };
    const original = structuredClone(documento);
    const bloco = { ordemDeOcupacao: ['AC'] };
    expect(definirPreenchimentoDasVagas(documento, bloco)).toEqual({
      ...documentoSemNada(),
      identificacao: { nome: 'Seleção' },
      preenchimentoDasVagas: bloco,
    });
    expect(documento).toEqual(original);
  });

  it('substitui o bloco sem criar a ordem anterior', () => {
    const documento = { ...documentoSemNada(), preenchimentoDasVagas: { ordemDeOcupacao: ['A'] } };
    const resultado = definirPreenchimentoDasVagas(documento, { ordemDeOcupacao: ['B'] });
    expect(resultado.preenchimentoDasVagas).toEqual({ ordemDeOcupacao: ['B'] });
    expect(resultado).not.toHaveProperty('ordemDeRemanejamento');
  });

  it.each([null, undefined])('preserva o documento quando o bloco é %s', (bloco) => {
    const documento = {
      ...documentoSemNada(),
      ordemDeRemanejamento: {},
      preenchimentoDasVagas: {},
    };
    expect(definirPreenchimentoDasVagas(documento, bloco)).toBe(documento);
  });

  it('lê o bloco presente ou null quando ausente', () => {
    const documento = documentoSemNada();
    expect(preenchimentoDoDocumento(documento)).toBeNull();
    expect(preenchimentoDoDocumento({ ...documento, preenchimentoDasVagas: {} })).toEqual({});
  });
});
