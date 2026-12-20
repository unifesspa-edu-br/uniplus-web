import { describe, expect, it } from 'vitest';
import { colocarNaPosicao, moverNaOrdem, rotuloDoBotao } from './ordem-de-ocupacao';

describe('ordem de ocupação', () => {
  const ordem = ['A', 'B', 'C'];
  it('move uma modalidade sem alterar a lista recebida', () => {
    expect(moverNaOrdem(ordem, 'B', 'subir')).toEqual(['B', 'A', 'C']);
    expect(moverNaOrdem(ordem, 'B', 'descer')).toEqual(['A', 'C', 'B']);
    expect(ordem).toEqual(['A', 'B', 'C']);
  });
  it('mantém as pontas e códigos ausentes', () => {
    expect(moverNaOrdem(ordem, 'A', 'subir')).toEqual(ordem);
    expect(moverNaOrdem(ordem, 'C', 'descer')).toEqual(ordem);
    expect(moverNaOrdem(ordem, 'D', 'subir')).toEqual(ordem);
  });
  it('limita a posição e ignora valores inválidos', () => {
    expect(colocarNaPosicao(ordem, 'B', 0)).toEqual(['B', 'A', 'C']);
    expect(colocarNaPosicao(ordem, 'B', 9)).toEqual(['A', 'C', 'B']);
    expect(colocarNaPosicao(ordem, 'B', NaN)).toEqual(ordem);
    expect(colocarNaPosicao(ordem, 'D', 1)).toEqual(ordem);
  });
  it('informa ação e posição no rótulo', () => {
    expect(rotuloDoBotao('subir', 'B', 2, 3)).toBe('Subir B, posição 2 de 3');
    expect(rotuloDoBotao('descer', 'B', 2, 3)).toBe('Descer B, posição 2 de 3');
  });
});
