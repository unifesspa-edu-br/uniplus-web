import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { apiOk } from './api-result';
import { apiResultInterceptor } from './api-result.interceptor';
import { useApiResource } from './use-api-resource';

describe('aplicar resposta ao recurso', () => {
  it('atualiza os dados e os cabeçalhos sem carregar de novo', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const recurso = TestBed.runInInjectionContext(() =>
      useApiResource<{ nome: string }>(() => undefined),
    );
    TestBed.tick();
    recurso.aplicar(apiOk({ nome: 'Novo' }, 200, new HttpHeaders({ ETag: '"2"' })));
    expect(recurso.data()).toEqual({ nome: 'Novo' });
    expect(recurso.value()?.headers.get('ETag')).toBe('"2"');
    expect(recurso.isLoading()).toBe(false);
    http.verify();
  });
});
