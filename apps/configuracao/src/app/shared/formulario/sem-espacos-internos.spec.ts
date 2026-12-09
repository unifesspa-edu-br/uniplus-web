import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { semEspacosInternos } from './sem-espacos-internos';

describe('validação de espaços internos', () => {
  it.each(['MAR ABA', 'MAR\tABA', 'MAR\u00a0ABA'])(
    'recusa espaço entre caracteres em %s',
    (valor) => {
      expect(semEspacosInternos(new FormControl(valor))).toEqual({ espacosInternos: true });
    },
  );

  it.each([' MARABA ', '', '   ', null])('aceita valor sem espaço interno: %s', (valor) => {
    expect(semEspacosInternos(new FormControl(valor))).toBe(null);
  });
});
