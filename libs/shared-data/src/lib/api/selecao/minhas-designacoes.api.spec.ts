import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import { MinhasDesignacoesApi } from './minhas-designacoes.api';
import { SELECAO_BASE_PATH } from './tokens';

describe('MinhasDesignacoesApi', () => {
  it('lê a lista da pessoa com a versão do contrato', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const resposta = firstValueFrom(TestBed.inject(MinhasDesignacoesApi).listar());
    const pedido = http.expectOne('/api/selecao/minhas-designacoes');
    expect(pedido.request.method).toBe('GET');
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('minhas-designacoes', 1),
    );
    pedido.flush([]);
    expect((await resposta).ok).toBe(true);
    http.verify();
  });
});
