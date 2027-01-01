import { HttpHeaders } from '@angular/common/http';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { apiOk } from '@uniplus/shared-core/http';

import { ConsultaDoConjunto } from './consulta-do-conjunto';
import { falhaDoServidor } from './catalogos.testing';

const VAZIA = () => of(apiOk([], 200, new HttpHeaders()));

describe('ConsultaDoConjunto', () => {
  const ler = <T>(consulta: ConsultaDoConjunto<T>) => consulta.ler().subscribe();

  it('guarda a resposta boa, ainda que vazia, e não a pede de novo', () => {
    const consultar = vi.fn(VAZIA);
    const consulta = new ConsultaDoConjunto(consultar);

    ler(consulta);
    ler(consulta);

    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it('não guarda a falha', () => {
    const consultar = vi.fn(falhaDoServidor);
    const consulta = new ConsultaDoConjunto(consultar);

    ler(consulta);
    ler(consulta);

    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it('depois de esquecer, pede de novo', () => {
    const consultar = vi.fn(VAZIA);
    const consulta = new ConsultaDoConjunto(consultar);
    ler(consulta);

    consulta.esquecer();
    ler(consulta);

    expect(consultar).toHaveBeenCalledTimes(2);
  });
});
