import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
  EnvioDoComando,
  apiResultInterceptor,
  comRecusaDePermissaoTratadaNaChamada,
  type ApiResult,
} from '@uniplus/shared-core/http';
import { describe, expect, it, vi } from 'vitest';
import { AceitesPendentes } from '../services/aceites-pendentes.service';
import { AuthService } from '../services/auth.service';
import { authErrorInterceptor } from './auth-error.interceptor';

const problema = {
  type: 'about:blank',
  title: 'Termo pendente',
  status: 403,
  code: 'uniplus.auth.aceite_do_termo_de_confidencialidade_pendente',
  traceId: '',
};

const recusaDoTermo = {
  status: 403,
  statusText: 'Forbidden',
  headers: { 'Content-Type': 'application/problem+json' },
};

describe('authErrorInterceptor: termo pendente', () => {
  function montar() {
    const solicitar = vi.fn();
    const navigate = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authErrorInterceptor, apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: {} },
        { provide: Router, useValue: { navigate, url: '/inicio', currentNavigation: () => null } },
        { provide: AceitesPendentes, useValue: { solicitar } },
      ],
    });
    return {
      solicitar,
      navigate,
      http: TestBed.inject(HttpClient),
      backend: TestBed.inject(HttpTestingController),
    };
  }

  it('solicita a janela sem navegar quando o problema é de aceite', () => {
    const c = montar();
    c.http.get('/protegido').subscribe();
    c.backend.expectOne('/protegido').flush(problema, {
      status: 403,
      statusText: 'Forbidden',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    expect(c.solicitar).toHaveBeenCalledOnce();
    expect(c.navigate).not.toHaveBeenCalled();
    c.backend.verify();
  });

  it('pede o aceite também quando a chamada trata a recusa na tela', () => {
    const c = montar();
    c.http.get('/consulta', { context: comRecusaDePermissaoTratadaNaChamada() }).subscribe();
    c.backend.expectOne('/consulta').flush(problema, {
      status: 403,
      statusText: 'Forbidden',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    expect(c.solicitar).toHaveBeenCalledOnce();
    expect(c.navigate).not.toHaveBeenCalled();
    c.backend.verify();
  });

  it('não pede o aceite nas outras recusas que a tela mostra', () => {
    const c = montar();
    c.http.get('/consulta', { context: comRecusaDePermissaoTratadaNaChamada() }).subscribe();
    c.backend
      .expectOne('/consulta')
      .flush({ ...problema, code: 'uniplus.auth.permissao_ausente' }, recusaDoTermo);
    expect(c.solicitar).not.toHaveBeenCalled();
    expect(c.navigate).not.toHaveBeenCalled();
  });

  it('o comando recusado pelo termo pede o aceite uma vez e pode ser repetido', async () => {
    const c = montar();
    const envio = new EnvioDoComando();
    const enviar = () =>
      envio.enviar({}, (context) => c.http.post<ApiResult<unknown>>('/comando', {}, { context }));

    const recusado = enviar();
    c.backend.expectOne('/comando').flush(problema, recusaDoTermo);
    expect(await recusado).toBe(false);
    expect(envio.recusa()?.problema?.code).toBe(problema.code);
    expect(c.solicitar).toHaveBeenCalledOnce();

    const repetido = enviar();
    c.backend.expectOne('/comando').flush(null, { status: 204, statusText: 'No Content' });
    expect(await repetido).toBe(true);
  });
});
