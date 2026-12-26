import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DocumentoDoResultadoApi } from './documento-do-resultado.api';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const ITEM = { processoSeletivoId: 'processo-1', produtoId: 'produto-1' };
const DO_ITEM = `${BASE}/api/selecao/processos-seletivos/processo-1/produtos-previstos/produto-1`;

describe('DocumentoDoResultadoApi', () => {
  let api: DocumentoDoResultadoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(DocumentoDoResultadoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('consulta o que impede publicar o item', async () => {
    const resposta = firstValueFrom(api.consultarImpedimentos(ITEM));

    const pedido = controller.expectOne(`${DO_ITEM}/impedimentos-da-publicacao`);
    expect(pedido.request.method).toBe('GET');
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('impedimentos-da-publicacao-do-resultado', 1),
    );
    pedido.flush({});
    await resposta;
  });
});
