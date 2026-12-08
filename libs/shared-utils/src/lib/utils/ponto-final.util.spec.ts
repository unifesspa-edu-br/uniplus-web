import { describe, expect, it } from 'vitest';
import { comPontoFinal } from './ponto-final.util';

describe('comPontoFinal', () => {
  it('acrescenta o ponto quando falta e mantém a pontuação que já existe', () => {
    expect(comPontoFinal('Erro interno ')).toBe('Erro interno.');
    expect(comPontoFinal('Falhou.')).toBe('Falhou.');
    expect(comPontoFinal('Falhou!')).toBe('Falhou!');
  });

  it.each(['!', '?', '…'])('não acrescenta ponto após %s', (pontuacao) => {
    expect(comPontoFinal(`Falhou${pontuacao}`)).toBe(`Falhou${pontuacao}`);
  });

  it('remove espaços no início e no fim', () => {
    expect(comPontoFinal('  Falhou  ')).toBe('Falhou.');
  });
});
