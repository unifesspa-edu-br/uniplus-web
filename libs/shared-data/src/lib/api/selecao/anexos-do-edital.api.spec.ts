import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor, buildVendorMimeAccept } from '@uniplus/shared-core/http';
import { DocumentosEAtosDoProcessoApi } from './documentos-e-atos-do-processo.api';
import { SELECAO_BASE_PATH } from './tokens';

describe('Anexos do edital na API', () => {
  let api: DocumentosEAtosDoProcessoApi;
  let http: HttpTestingController;
  const base = '/api/selecao/processos-seletivos/processo';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    api = TestBed.inject(DocumentosEAtosDoProcessoApi);
    http = TestBed.inject(HttpTestingController);
  });

  it('lê os anexos pelo tipo de conteúdo próprio', async () => {
    const resposta = firstValueFrom(api.listarAnexosDoEdital('processo'));
    const pedido = http.expectOne(`${base}/edital/anexos`);
    expect(pedido.request.method).toBe('GET');
    expect(pedido.request.headers.get('Accept')).toBe(buildVendorMimeAccept('anexo-do-edital', 1));
    pedido.flush([]);
    expect((await resposta).ok).toBe(true);
    http.verify();
  });

  it('guarda a lista completa sem chave de repetição', async () => {
    const corpo = { anexos: [{ documentoId: 'documento', nome: 'Cronograma' }] };
    const resposta = firstValueFrom(api.definirAnexosDoEdital('processo', corpo));
    const pedido = http.expectOne(`${base}/edital/anexos`);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual(corpo);
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(false);
    pedido.flush([]);
    expect((await resposta).ok).toBe(true);
    http.verify();
  });

  it('remove o documento sem corpo nem chave de repetição', async () => {
    const resposta = firstValueFrom(api.removerDocumentoAPublicar('processo', 'documento'));
    const pedido = http.expectOne(`${base}/documentos-a-publicar/documento`);
    expect(pedido.request.method).toBe('DELETE');
    expect(pedido.request.body).toBeNull();
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(false);
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    expect((await resposta).ok).toBe(true);
    http.verify();
  });
});
