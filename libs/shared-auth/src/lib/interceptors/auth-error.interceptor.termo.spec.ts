import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import {
  apiResultInterceptor,
  comRecusaDePermissaoTratadaNaChamada,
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

  it('não reabre quando a chamada trata a recusa', () => {
    const c = montar();
    c.http.get('/consulta', { context: comRecusaDePermissaoTratadaNaChamada() }).subscribe();
    c.backend.expectOne('/consulta').flush(problema, {
      status: 403,
      statusText: 'Forbidden',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    expect(c.solicitar).not.toHaveBeenCalled();
    expect(c.navigate).not.toHaveBeenCalled();
    c.backend.verify();
  });
});
