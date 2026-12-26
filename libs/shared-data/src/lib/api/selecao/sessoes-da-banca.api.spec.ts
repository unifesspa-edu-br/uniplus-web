import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
} from '@uniplus/shared-core/http';
import { SessoesDaBancaApi } from './sessoes-da-banca.api';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const BANCA = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b';

describe('cliente das sessões da banca', () => {
  let api: SessoesDaBancaApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    api = TestBed.inject(SessoesDaBancaApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pede os endereços das salas pela rota da sessão, com o tipo de conteúdo próprio', () => {
    api.links(LOCAL, 's1').subscribe();

    const { request } = http.expectOne(`${BANCA}/sessoes/s1/links`);

    expect(request.method).toBe('GET');
    expect(request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'links-da-sessao-da-banca',
      version: 1,
    });
    expect(request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });
});
