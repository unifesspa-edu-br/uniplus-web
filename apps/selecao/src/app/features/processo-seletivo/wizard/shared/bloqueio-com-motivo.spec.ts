import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';

import { bloqueioComMotivo, bloqueioDoMomento } from './bloqueio-com-motivo';

describe('bloqueioComMotivo', () => {
  it('acompanha uma razão', () => {
    const ativa = signal(false);
    const bloqueio = bloqueioComMotivo([{ ativa, valor: 'aviso' }]);
    expect(bloqueio.bloqueado()).toBe(false);
    expect(bloqueio.motivo()).toBeNull();
    ativa.set(true);
    expect(bloqueio.bloqueado()).toBe(true);
    expect(bloqueio.motivo()).toBe('aviso');
    ativa.set(false);
    expect(bloqueio.bloqueado()).toBe(false);
    expect(bloqueio.motivo()).toBeNull();
  });
});

describe('bloqueioDoMomento', () => {
  it('não bloqueia sem razão ativa', () => {
    expect(bloqueioDoMomento([])).toEqual({ bloqueado: false, motivo: null });
    expect(bloqueioDoMomento([{ ativa: () => false, valor: 'aviso' }])).toEqual({
      bloqueado: false,
      motivo: null,
    });
  });

  it('usa a primeira razão ativa', () => {
    expect(
      bloqueioDoMomento([
        { ativa: () => true, valor: 'primeira' },
        { ativa: () => true, valor: 'segunda' },
      ]),
    ).toEqual({ bloqueado: true, motivo: 'primeira' });
  });

  it('bloqueia com motivo nulo', () => {
    expect(bloqueioDoMomento([{ ativa: () => true, valor: null }])).toEqual({
      bloqueado: true,
      motivo: null,
    });
  });
});
