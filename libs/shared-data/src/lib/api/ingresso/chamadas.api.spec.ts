import { HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { ChamadasApi } from './chamadas.api';
import { INGRESSO_BASE_PATH } from './tokens';

describe('ChamadasApi', () => {
  it('adia o fim do envio pela rota da chamada', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: INGRESSO_BASE_PATH, useValue: 'https://api' },
      ],
    });
    const pedido = { fimDoEnvio: '2027-02-04T18:00:00-03:00', motivo: 'Falta de energia' };

    TestBed.inject(ChamadasApi)
      .prorrogar(
        { processoSeletivoId: 'p1', faseId: 'f1', chamadaId: 'c1' },
        pedido,
        new HttpContext(),
      )
      .subscribe();

    const envio = TestBed.inject(HttpTestingController).expectOne(
      'https://api/api/ingresso/processos-seletivos/p1/fases/f1/chamadas/c1/prorrogacoes',
    );
    expect(envio.request.method).toBe('POST');
    expect(envio.request.body).toEqual(pedido);
    expect(envio.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.prorrogacao-da-chamada.v1+json',
    );
    envio.flush({});
  });

  it('publica a chamada pela rota da fase', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: INGRESSO_BASE_PATH, useValue: 'https://api' },
      ],
    });
    const pedido = {
      numero: 2,
      inicioDoEnvio: '2027-01-29T08:00:00-03:00',
      fimDoEnvio: '2027-02-02T18:00:00-03:00',
      resumoDaProposta: 'resumo',
      ato: {
        numero: null,
        dataDoAto: '2027-01-29',
        assinante: 'Marina Teste',
        documentoPrincipalId: 'd1',
      },
    };

    TestBed.inject(ChamadasApi)
      .publicar({ processoSeletivoId: 'p1', faseId: 'f1' }, pedido, new HttpContext())
      .subscribe();

    const envio = TestBed.inject(HttpTestingController).expectOne(
      'https://api/api/ingresso/processos-seletivos/p1/fases/f1/chamadas',
    );
    expect(envio.request.method).toBe('POST');
    expect(envio.request.body).toEqual(pedido);
    expect(envio.request.headers.get('Accept')).toBe('application/vnd.uniplus.chamada.v1+json');
    envio.flush({});
  });
});
