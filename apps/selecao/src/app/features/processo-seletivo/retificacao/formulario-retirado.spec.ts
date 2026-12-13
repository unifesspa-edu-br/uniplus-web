import { describe, expect, it } from 'vitest';
import { formularioRetirado } from './formulario-retirado';
import { documentoDaVersao } from './retificacao.testing';

describe('formulário retirado', () => {
  it('identifica retirada da base, mas não inclusão nem manutenção', () => {
    const base = { ...documentoDaVersao('Processo'), formularios: [{ codigo: 'A' }] };
    expect(formularioRetirado(base, { ...base, formularios: [] })).toBe(true);
    expect(formularioRetirado(base, base)).toBe(false);
    expect(formularioRetirado({ ...base, formularios: [] }, base)).toBe(false);
  });
});
