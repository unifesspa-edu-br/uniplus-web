import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { ConvitesDeAssinanteApi } from './convites-de-assinante.api';
import { CONFIGURACAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const RECURSO = `${BASE}/api/configuracao/convites-de-assinante`;
const REFERENCIA = '01960000-0000-7000-8000-0000000000a1';

describe('ConvitesDeAssinanteApi', () => {
  let api: ConvitesDeAssinanteApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(ConvitesDeAssinanteApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('consultar() leva a referência só no corpo e entrega o ETag', async () => {
    const promessa = firstValueFrom(api.consultar(REFERENCIA));
    const pedido = controller.expectOne(`${RECURSO}/consulta`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual({ referencia: REFERENCIA });
    pedido.flush(
      { nome: 'Betina Teste', nomeDaUnidade: 'CGA', revisaoDoAceite: 1 },
      { headers: { ETag: '"1"', 'Content-Type': 'application/json' } },
    );

    expect((await promessa).headers.get('ETag')).toBe('"1"');
  });

  it('aceitar() leva a referência só no corpo e o ETag lido no If-Match', async () => {
    const promessa = firstValueFrom(api.aceitar(REFERENCIA, '"1"'));
    const pedido = controller.expectOne(`${RECURSO}/aceite`);
    expect(pedido.request.body).toEqual({ referencia: REFERENCIA });
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    pedido.flush(null, { status: 204, statusText: 'No Content' });

    expect((await promessa).ok).toBe(true);
  });
});
