import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { SELECAO_BASE_PATH } from './tokens';
import { VagasDoProcessoApi } from './vagas-do-processo.api';

describe('VagasDoProcessoApi', () => {
  it('envia o preenchimento inteiro com chave de idempotência', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    const api = TestBed.inject(VagasDoProcessoApi);
    const http = TestBed.inject(HttpTestingController);
    const bloco = { ordemDeOcupacao: ['AC'], quadroDeRemanejamento: [] };
    const resposta = firstValueFrom(
      api.definirPreenchimentoDasVagas('123', bloco, withIdempotencyKey('chave')),
    );
    const pedido = http.expectOne(
      'http://localhost:5000/api/selecao/processos-seletivos/123/preenchimento-das-vagas',
    );
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual(bloco);
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    await resposta;
    http.verify();
  });
});
