import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ProcessosSeletivosApi } from './processos-seletivos.api';
import { SELECAO_BASE_PATH } from './tokens';

describe('Andamento das fases', () => {
  it('consulta o andamento com o tipo de resposta da rota', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    const resultado = firstValueFrom(
      TestBed.inject(ProcessosSeletivosApi).obterAndamentoDasFases('123'),
    );
    const controle = TestBed.inject(HttpTestingController);
    const requisicao = controle.expectOne(
      'http://localhost:5000/api/selecao/processos-seletivos/123/andamento-fases',
    );
    expect(requisicao.request.method).toBe('GET');
    expect(requisicao.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('andamento-fases-do-processo', 1),
    );
    requisicao.flush({ numeroDaVersao: 3, fases: [] });
    expect(await resultado).toMatchObject({ ok: true, data: { numeroDaVersao: 3, fases: [] } });
    controle.verify();
  });
});
