import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor, buildVendorMimeAccept, isApiOk } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ArquivoAssinadoApi } from './arquivo-assinado.api';
import type { ArquivoAssinadoDto, EnvioDoAssinadoIniciadoDto } from './arquivo-assinado.contrato';
import { StatusArquivoEnviadoCodigo } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

const gerado = {
  origem: { processoSeletivoId: 'p', produtoId: 'produto' },
  documentoId: 'd',
  arquivoId: 'a',
};
const url =
  '/api/selecao/processos-seletivos/p/produtos-previstos/produto/documentos-do-resultado/d/arquivos/a/assinado';
const daChamada = {
  ...gerado,
  origem: { processoId: 'p', faseId: 'f', chamadaId: 'c', produtoId: 'produto' },
};
const urlDaChamada =
  '/api/selecao/processos-seletivos/p/fases/f/chamadas/c/produtos/produto/resultado-preliminar/documentos-do-resultado/d/arquivos/a/assinado';
const envio: EnvioDoAssinadoIniciadoDto = {
  id: 's',
  urlUpload: 'https://arquivos.exemplo/envio',
  contentTypeExigido: 'application/pdf',
  expiraEm: '2027-01-01T00:00:00Z',
};
const assinado: ArquivoAssinadoDto = {
  id: 's',
  situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  motivoDaRecusa: null,
  mensagem: null,
  criadoEm: '2027-01-01T00:00:00Z',
  confirmadoEm: '2027-01-01T00:01:00Z',
};

describe('ArquivoAssinadoApi', () => {
  let api: ArquivoAssinadoApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    api = TestBed.inject(ArquivoAssinadoApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('pede o endereço sem corpo e com chave', async () => {
    const resposta = firstValueFrom(api.iniciar(gerado, withIdempotencyKey('chave')));
    const pedido = http.expectOne(url);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toBeNull();
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
    pedido.flush(envio, { status: 201, statusText: 'Created' });
    expect(await resposta).toMatchObject({ data: envio });
  });

  it('confirma com etag e chave', async () => {
    const resposta = firstValueFrom(
      api.confirmar(gerado, 's', '"etag"', withIdempotencyKey('chave')),
    );
    const pedido = http.expectOne(`${url}/s/confirmacao`);
    expect(pedido.request.body).toEqual({ etag: '"etag"' });
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
    pedido.flush(assinado);
    expect(await resposta).toMatchObject({ data: assinado });
  });

  it('inicia, confirma e abre o assinado da lista abaixo do endereço da chamada', () => {
    api.iniciar(daChamada, withIdempotencyKey('inicio')).subscribe();
    api.confirmar(daChamada, 's', '"etag"', withIdempotencyKey('confirmacao')).subscribe();
    api.acessar(daChamada, 's').subscribe();

    const pedidos = [urlDaChamada, `${urlDaChamada}/s/confirmacao`, `${urlDaChamada}/s/acesso`].map(
      (endereco) => http.expectOne(endereco).request.method,
    );

    expect(pedidos).toEqual(['POST', 'POST', 'GET']);
  });

  it('pede o acesso temporário', async () => {
    const resposta = firstValueFrom(api.acessar(gerado, 's'));
    const pedido = http.expectOne(`${url}/s/acesso`);
    expect(pedido.request.method).toBe('GET');
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('acesso-documento-a-publicar', 1),
    );
    pedido.flush({ url: 'https://arquivos.exemplo/a.pdf', expiraEm: '2027-01-01T00:00:00Z' });
    expect(isApiOk(await resposta)).toBe(true);
  });
});
