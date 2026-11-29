import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk, ProblemI18nService } from '@uniplus/shared-core/http';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { LeituraDeCatalogo } from './leitura-de-catalogo';

describe('LeituraDeCatalogo', () => {
  it('distingue lista vazia da recusa e permite nova tentativa', () => {
    const headers = new HttpHeaders();
    const problem = {
      type: 'about:blank',
      title: 'Título da API',
      detail: 'Detalhe',
      status: 422,
      code: 'recusa',
      traceId: '',
    };
    const buscar = vi
      .fn()
      .mockReturnValueOnce(of(apiFailure(problem, 422, headers)))
      .mockReturnValueOnce(of(apiOk([], 200, headers)));
    const aplicar = vi.fn();
    const leitura = TestBed.runInInjectionContext(() => new LeituraDeCatalogo({ buscar, aplicar }));
    leitura.carregar();
    expect(leitura.erro()).toBe('Título da API');
    expect(aplicar).not.toHaveBeenCalled();
    leitura.carregar();
    expect(leitura.erro()).toBeNull();
    expect(aplicar).toHaveBeenCalledWith([]);
  });

  it('resolve erro HTTP bruto sem ProblemDetails', () => {
    const buscar = () => throwError(() => new HttpErrorResponse({ status: 0 }));
    const leitura = TestBed.runInInjectionContext(
      () => new LeituraDeCatalogo({ buscar, aplicar: () => undefined }),
    );
    leitura.carregar();
    expect(leitura.erro()).toBe(TestBed.inject(ProblemI18nService).semResposta().title);
  });
});
