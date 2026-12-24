import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { ResumoDaRelacao } from './resumo-da-relacao';

const ROTA = '/api/resumo';

describe('ResumoDaRelacao', () => {
  const propagar = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
  };

  /** A indicação gravada durante uma leitura: a resposta em andamento pode ser a de antes. */
  it('reler com a leitura em andamento a cancela e pede de novo', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const resumo = TestBed.runInInjectionContext(
      () => new ResumoDaRelacao(signal('escopo'), () => ({ url: ROTA })),
    );
    await propagar();
    const anterior = http.expectOne(ROTA);

    resumo.reler();
    await propagar();

    expect(anterior.cancelled).toBe(true);
    http.expectOne(ROTA).flush({ situacoes: [] });
    http.verify();
  });
});
