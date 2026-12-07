import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, type Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  apiResultInterceptor,
  buildVendorMimeAccept,
  type ApiResult,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { CONFIGURACAO_BASE_PATH, ModelosDocumentoApi } from '@uniplus/shared-data/configuracao';

const BASE = 'http://localhost:5000';
const URL = `${BASE}/api/configuracao/admin/modelos-documento`;

describe('ModelosDocumentoApi', () => {
  let api: ModelosDocumentoApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(ModelosDocumentoApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('lista com filtros, cursor e Accept versionado', async () => {
    const resposta = firstValueFrom(
      api.listar({ tipoDeDocumentoId: 't1', situacao: 'ATIVO', cursor: 'abc', direction: 'next' }),
    );
    const req = http.expectOne((r) => r.url === URL);
    expect(req.request.params.get('tipoDeDocumentoId')).toBe('t1');
    expect(req.request.params.get('situacao')).toBe('ATIVO');
    expect(req.request.params.get('cursor')).toBe('abc');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('modelo-documento', 1));
    req.flush([]);
    expect((await resposta).ok).toBe(true);
  });

  it('envia a chave na criação e preserva os dados', async () => {
    const dados = { nome: 'Modelo', descricao: null, tipoDeDocumentoId: 't1' };
    const resposta = firstValueFrom(api.criar(dados, withIdempotencyKey('chave')));
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dados);
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave');
    req.flush('modelo-1', {
      status: 201,
      statusText: 'Created',
      headers: { Location: `${URL}/modelo-1` },
    });
    const resultado = await resposta;
    expect(resultado.ok && resultado.data).toBe('modelo-1');
    expect(resultado.headers.get('Location')).toBe(`${URL}/modelo-1`);
  });

  it('usa os caminhos e os métodos dos arquivos', async () => {
    const resposta = firstValueFrom(
      api.confirmarArquivo('m/1', 'a/1', 'etag-do-arquivo', withIdempotencyKey('chave')),
    );
    const req = http.expectOne(`${URL}/m%2F1/arquivos/a%2F1/confirmacao`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ etag: 'etag-do-arquivo' });
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave');
    expect(req.request.headers.get('Accept')).toBeNull();
    req.flush({ id: 'a1' });
    await resposta;
  });
  it.each([
    ['obter', 'GET', '/m%2F1', 'modelo-documento'],
    ['acesso', 'GET', '/m%2F1/arquivos/a%2F1/acesso', 'modelo-documento'],
  ])('consulta %s com o recurso versionado', async (operacao, metodo, caminho, recurso) => {
    const chamadas: Record<string, () => Observable<ApiResult<unknown>>> = {
      obter: () => api.obter('m/1'),
      acesso: () => api.acessoAoArquivo('m/1', 'a/1'),
    };
    const resposta = firstValueFrom(chamadas[operacao]());
    const req = http.expectOne(URL + caminho);
    expect(req.request.method).toBe(metodo);
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept(recurso, 1));
    req.flush({}, { headers: { 'Cache-Control': 'no-store' } });
    expect((await resposta).headers.get('Cache-Control')).toBe('no-store');
  });

  it.each([
    ['atualizar', 'PUT', '/m%2F1', { nome: 'Modelo', descricao: null, tipoDeDocumentoId: 't1' }],
    ['ativar', 'POST', '/m%2F1/ativacao', null],
    ['inativar', 'POST', '/m%2F1/inativacao', null],
    ['iniciar', 'POST', '/m%2F1/arquivos', { formato: 'PDF', nomeArquivo: 'x.pdf' }],
  ])('envia %s com caminho, corpo e chave', async (operacao, metodo, caminho, corpo) => {
    const contexto = withIdempotencyKey('chave');
    const dados = { nome: 'Modelo', descricao: null, tipoDeDocumentoId: 't1' };
    const chamadas: Record<string, () => Observable<unknown>> = {
      atualizar: () => api.atualizar('m/1', dados, contexto),
      ativar: () => api.ativar('m/1', contexto),
      inativar: () => api.inativar('m/1', contexto),
      iniciar: () => api.iniciarEnvio('m/1', { formato: 'PDF', nomeArquivo: 'x.pdf' }, contexto),
    };
    const resposta = firstValueFrom(chamadas[operacao]());
    const req = http.expectOne(URL + caminho);
    expect(req.request.method).toBe(metodo);
    expect(req.request.body).toEqual(corpo);
    expect(req.request.headers.get('Idempotency-Key')).toBe('chave');
    if (operacao === 'iniciar') expect(req.request.headers.get('Accept')).toBeNull();
    req.flush(null);
    await resposta;
  });

  it('retira o arquivo pelo caminho codificado', async () => {
    const resposta = firstValueFrom(api.retirarArquivo('m/1', 'a/1'));
    const req = http.expectOne(`${URL}/m%2F1/arquivos/a%2F1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    await resposta;
  });
});
