import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IdentificadoresDaApuracaoApi } from './identificadores-da-apuracao.api';
import { SELECAO_BASE_PATH } from './tokens';

const local = { processoId: 'p/1', faseId: 'f 1', bancaId: 'b/1' };
const rota =
  '/base/api/selecao/processos-seletivos/p%2F1/fases/f%201/bancas/b%2F1/apuracao-da-homologacao/identificadores';

describe('IdentificadoresDaApuracaoApi', () => {
  let api: IdentificadoresDaApuracaoApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '/base' },
      ],
    });
    api = TestBed.inject(IdentificadoresDaApuracaoApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('pede até mil identificadores omitindo filtros padrão', () => {
    api
      .listar(local, { sugestao: 'todas', situacaoDoParecer: 'todas', numeroDaInscricao: ' ' })
      .subscribe();
    const req = http.expectOne(`${rota}?limit=1000`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'inscricao-do-processo',
      version: 1,
    });
    req.flush([]);
  });

  it('repassa filtros e cursor', () => {
    api
      .listar(
        local,
        { sugestao: 'deferir', situacaoDoParecer: 'com-parecer', numeroDaInscricao: ' 123 ' },
        'proximo',
      )
      .subscribe();
    const req = http.expectOne(
      `${rota}?sugestao=deferir&situacaoDoParecer=com-parecer&numeroDaInscricao=123&cursor=proximo&direction=next`,
    );
    req.flush([]);
  });
});
