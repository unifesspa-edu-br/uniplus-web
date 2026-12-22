import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AUTORIZACAO_BASE_PATH } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { alteracoesDeAcessoInterceptor } from './alteracoes-de-acesso.interceptor';
import { AlteracoesDeAcesso } from './alteracoes-de-acesso.service';

const ACESSO = 'http://api.test/api/autorizacao/pedidos';

describe('alteracoesDeAcessoInterceptor', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([alteracoesDeAcessoInterceptor, apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: AUTORIZACAO_BASE_PATH, useValue: 'http://api.test' },
      ],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function alteracoesDepoisDe(
    metodo: string,
    url: string,
    responder: (requisicao: TestRequest) => void,
  ): number {
    TestBed.inject(HttpClient).request(metodo, url).subscribe();
    responder(TestBed.inject(HttpTestingController).expectOne(url));
    return TestBed.inject(AlteracoesDeAcesso).alteracoesConfirmadas();
  }

  const aceitar = (requisicao: TestRequest) =>
    requisicao.flush(null, { status: 204, statusText: 'No Content' });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('registra %s aceito no acesso', (metodo) => {
    expect(alteracoesDepoisDe(metodo, ACESSO, aceitar)).toBe(1);
  });

  it.each([409, 422])('não registra a escrita recusada com %i', (status) => {
    const recusar = (requisicao: TestRequest) =>
      requisicao.flush({}, { status, statusText: 'Recusado' });

    expect(alteracoesDepoisDe('POST', ACESSO, recusar)).toBe(0);
  });

  it('não registra a escrita que falha na rede', () => {
    const falhar = (requisicao: TestRequest) => requisicao.error(new ProgressEvent('error'));

    expect(alteracoesDepoisDe('POST', ACESSO, falhar)).toBe(0);
  });

  it.each(['GET', 'HEAD', 'OPTIONS'])('não registra a leitura com %s', (metodo) => {
    expect(alteracoesDepoisDe(metodo, ACESSO, aceitar)).toBe(0);
  });

  it('não registra a escrita em outro módulo', () => {
    const outroModulo = 'http://api.test/api/configuracao/campi';

    expect(alteracoesDepoisDe('POST', outroModulo, aceitar)).toBe(0);
  });
});
