import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';

import { bloqueioComMotivo, bloqueioDoMomento } from './bloqueio-com-motivo';

describe('bloqueioComMotivo', () => {
  it('não bloqueia sem razões ativas', () => {
    const bloqueio = bloqueioComMotivo([]);
    expect(bloqueio.bloqueado()).toBe(false);
    expect(bloqueio.motivo()).toBeNull();
  });

  it('acompanha uma razão', () => {
    const ativa = signal(false);
    const bloqueio = bloqueioComMotivo([{ ativa, valor: 'aviso' }]);
    expect(bloqueio.bloqueado()).toBe(false);
    ativa.set(true);
    expect(bloqueio.bloqueado()).toBe(true);
    expect(bloqueio.motivo()).toBe('aviso');
  });

  it('usa a primeira razão ativa', () => {
    const bloqueio = bloqueioComMotivo([
      { ativa: () => true, valor: 'primeira' },
      { ativa: () => true, valor: 'segunda' },
    ]);
    expect(bloqueio.bloqueado()).toBe(true);
    expect(bloqueio.motivo()).toBe('primeira');
  });

  it('bloqueia mesmo quando o valor da razão ativa é nulo', () => {
    const bloqueio = bloqueioComMotivo([{ ativa: () => true, valor: null }]);
    expect(bloqueio.bloqueado()).toBe(true);
    expect(bloqueio.motivo()).toBeNull();
  });
});

describe('bloqueioDoMomento', () => {
  it('não bloqueia sem razão ativa', () => {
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
