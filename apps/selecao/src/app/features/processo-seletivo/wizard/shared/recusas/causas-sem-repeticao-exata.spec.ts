import { describe, expect, it } from 'vitest';
import { causasSemRepeticaoExata } from './causas-sem-repeticao-exata';

const causa = (lista: string, identificador: string) => ({
  field: 'fases.ordem',
  code: 'ordem',
  message: 'Confira a ordem.',
  identificadores: [{ lista, identificador }],
});

describe('causasSemRepeticaoExata', () => {
  it('mantém as causas iguais que apontam itens diferentes', () => {
    const errors = [causa('fases', 'a'), causa('fases', 'b'), causa('fases', 'a')];

    expect(causasSemRepeticaoExata({ errors } as never)).toEqual(errors.slice(0, 2));
  });
});
