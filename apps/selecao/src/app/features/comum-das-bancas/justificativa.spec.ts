import { describe, expect, it } from 'vitest';

import { contadorDoTexto, erroDaJustificativa } from './justificativa';

const NO_LIMITE = 'a'.repeat(500);

describe('justificativa', () => {
  it('pede o texto quando há só espaços', () => {
    expect(erroDaJustificativa('   ')).toBe('Escreva a justificativa.');
  });

  it('não conta os espaços das pontas no limite nem no contador', () => {
    expect(erroDaJustificativa(`  ${NO_LIMITE}  `)).toBe('');
    expect(contadorDoTexto(`  ${NO_LIMITE}  `)).toBe('500 de 500 caracteres');
  });

  it('recusa o texto que passa do limite', () => {
    expect(erroDaJustificativa(`${NO_LIMITE}a`)).toContain('no máximo 500 caracteres');
  });
});
