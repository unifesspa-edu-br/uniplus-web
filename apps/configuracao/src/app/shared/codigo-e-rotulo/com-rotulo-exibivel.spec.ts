import { describe, expect, it } from 'vitest';
import { comRotuloExibivel, temCodigoUtilizavel, textoExibivel } from './com-rotulo-exibivel';

describe('comRotuloExibivel', () => {
  it('mantém o rótulo quando ele existe', () => {
    expect(comRotuloExibivel({ codigo: 'A', rotulo: 'Área A' }).rotulo).toBe('Área A');
  });

  it.each([[''], ['   '], [null], [undefined]])('rótulo %j cai no código', (rotulo) => {
    expect(comRotuloExibivel({ codigo: 'A', rotulo }).rotulo).toBe('A');
  });

  it('sem rótulo nem código, o rótulo fica vazio', () => {
    expect(comRotuloExibivel({ codigo: null, rotulo: null })).toEqual({ codigo: '', rotulo: '' });
  });
});

describe('código como veio', () => {
  it('comRotuloExibivel mantém o código sem aparar e o usa como rótulo de reserva', () => {
    expect(comRotuloExibivel({ codigo: '  A ', rotulo: ' ' })).toEqual({
      codigo: '  A ',
      rotulo: '  A ',
    });
  });

  it.each([[undefined], [null], [''], ['   ']])('código %j não é utilizável', (codigo) => {
    expect(temCodigoUtilizavel({ codigo })).toBe(false);
  });

  it('textoExibivel usa o rótulo, depois o código, depois o traço', () => {
    expect(textoExibivel({ codigo: 'A', rotulo: 'Área' })).toBe('Área');
    expect(textoExibivel({ codigo: ' A ', rotulo: ' ' })).toBe('A');
    expect(textoExibivel({ codigo: '', rotulo: null })).toBe('—');
    expect(textoExibivel(null)).toBe('—');
  });
});
