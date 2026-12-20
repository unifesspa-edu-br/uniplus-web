import { signal } from '@angular/core';
import { descricaoDaIndisponibilidade } from './descricao-da-indisponibilidade';

describe('descricaoDaIndisponibilidade', () => {
  it('prioriza o motivo da parada', () => {
    expect(
      descricaoDaIndisponibilidade(
        { parada: signal(true), idDoMotivo: signal('parada') },
        'limite',
      ),
    ).toBe('parada');
  });
  it('usa o limite quando a parada não tem motivo', () => {
    expect(
      descricaoDaIndisponibilidade({ parada: signal(true), idDoMotivo: signal(null) }, 'limite'),
    ).toBe('limite');
  });
  it('sem parada usa o limite ou nulo', () => {
    const parada = { parada: signal(false), idDoMotivo: signal(null) };
    expect(descricaoDaIndisponibilidade(parada, 'limite')).toBe('limite');
    expect(descricaoDaIndisponibilidade(parada, null)).toBeNull();
  });
});
