import { describe, expect, it } from 'vitest';
import { semValoresAusentes } from './sem-valores-ausentes';

describe('semValoresAusentes', () => {
  it('remove valores nulos', () => {
    expect(semValoresAusentes({ campo: null })).toEqual({});
  });
  it('remove valores indefinidos', () => {
    expect(semValoresAusentes({ campo: undefined })).toEqual({});
  });
  it('mantém valores falsos', () => {
    expect(semValoresAusentes({ zero: 0, vazio: '', nao: false })).toEqual({
      zero: 0,
      vazio: '',
      nao: false,
    });
  });
  it('preserva objetos e listas aninhados', () => {
    const valor = { lista: [null, undefined], objeto: { campo: null } };
    expect(semValoresAusentes(valor)).toEqual(valor);
  });
});
