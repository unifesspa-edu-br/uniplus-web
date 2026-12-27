import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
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
import { RecursosDaInscricaoApi } from './recursos.api';
import type { RecursoRequest } from './recursos.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const IDENTIFICACAO = { processoSeletivoId: 'p 1', prazoDeRecursoId: 'r/1' };
const INSCRICAO = `${BASE}/api/selecao/processos-seletivos/p%201/inscricao`;
const RECURSOS = `${INSCRICAO}/recursos`;
const RECURSO = `${RECURSOS}/r%2F1`;
const PEDIDO: RecursoRequest = {
  decisoes: [],
  respostas: { justificativa: 'Texto' },
  grupos: null,
  aceites: [],
};

describe('RecursosDaInscricaoApi', () => {
  let api: RecursosDaInscricaoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(RecursosDaInscricaoApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  type Leitura = readonly [string, () => Observable<ApiResult<unknown>>, string, string];
  it.each<Leitura>([
    [
      'resultados',
      () => api.listarResultados('p 1'),
      `${INSCRICAO}/resultados`,
      'resultados-da-inscricao',
    ],
    ['recursos', () => api.listar('p 1'), RECURSOS, 'recursos-da-inscricao'],
    [
      'formulário',
      () => api.obterFormulario(IDENTIFICACAO),
      `${RECURSO}/formulario`,
      'formulario-do-recurso',
    ],
    ['recurso', () => api.obter(IDENTIFICACAO), RECURSO, 'recurso'],
    ['versões', () => api.listarVersoes(IDENTIFICACAO), `${RECURSO}/versoes`, 'versoes-do-recurso'],
    [
      'comprovante',
      () => api.obterComprovante(IDENTIFICACAO, 2),
      `${RECURSO}/versoes/2`,
      'comprovante-do-recurso',
    ],
    [
      'acesso ao arquivo',
      () => api.obterAcessoAoArquivo(IDENTIFICACAO, 'a/1'),
      `${RECURSO}/documentos/arquivos/a%2F1/acesso`,
      'acesso-arquivo-do-candidato',
    ],
  ])('consulta %s e entrega a resposta e o ETag', async (_, ler, url, tipo) => {
    const resposta = firstValueFrom(ler());
    const req = http.expectOne(url);
    expect(req.request.method).toBe('GET');
    expect(req.request.body).toBeNull();
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept(tipo, 1));
    req.flush({ valor: 'recebido' }, { headers: new HttpHeaders({ ETag: '"v2"' }) });
    const resultado = await resposta;
    expect(resultado).toMatchObject({
      ok: true,
      data: { valor: 'recebido' },
    });
    expect(resultado.headers.get('ETag')).toBe('"v2"');
  });

  it.each(['POST', 'PUT'] as const)(
    'envia recurso por %s com os cabeçalhos e o corpo',
    async (metodo) => {
      const contexto = withIdempotencyKey('chave-1');
      const resposta = firstValueFrom(
        metodo === 'POST'
          ? api.apresentar(IDENTIFICACAO, PEDIDO, contexto)
          : api.alterar(IDENTIFICACAO, PEDIDO, '"v2"', contexto),
      );
      const req = http.expectOne(RECURSO);
      expect(req.request.method).toBe(metodo);
      expect(req.request.body).toEqual(PEDIDO);
      expect(req.request.headers.get('Idempotency-Key')).toBe('chave-1');
      expect(req.request.headers.get('If-Match')).toBe(metodo === 'PUT' ? '"v2"' : null);
      expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('recibo-do-recurso', 1));
      req.flush({ versao: 2 });
      expect(await resposta).toMatchObject({ ok: true, data: { versao: 2 } });
    },
  );

  it('inicia o envio de documento', async () => {
    const pedido = { exigenciaId: 'e1', tipoDeMidia: 'application/pdf', tamanhoBytes: 7 };
    const resposta = firstValueFrom(
      api.iniciarEnvioDeDocumento(IDENTIFICACAO, pedido, withIdempotencyKey('iniciar')),
    );
    const req = http.expectOne(`${RECURSO}/documentos/envios`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('iniciar');
    expect(req.request.body).toEqual(pedido);
    req.flush({ arquivoId: 'a1' }, { status: 201, statusText: 'Created' });
    expect(await resposta).toMatchObject({ ok: true, status: 201, data: { arquivoId: 'a1' } });
  });

  it('confirma o envio de documento', async () => {
    const pedido = { etag: '"arquivo"' };
    const resposta = firstValueFrom(
      api.confirmarEnvioDeDocumento(IDENTIFICACAO, 'a/1', pedido, withIdempotencyKey('confirmar')),
    );
    const req = http.expectOne(`${RECURSO}/documentos/envios/a%2F1/confirmacao`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('confirmar');
    expect(req.request.body).toEqual(pedido);
    req.flush({ id: 'a1' });
    expect(await resposta).toMatchObject({ ok: true, data: { id: 'a1' } });
  });

  it('remove o arquivo', async () => {
    const resposta = firstValueFrom(
      api.removerArquivo(IDENTIFICACAO, 'a/1', withIdempotencyKey('remover')),
    );
    const req = http.expectOne(`${RECURSO}/documentos/arquivos/a%2F1`);
    expect(req.request.method).toBe('DELETE');
    expect(req.request.body).toBeNull();
    expect(req.request.headers.get('Idempotency-Key')).toBe('remover');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(await resposta).toMatchObject({ ok: true, status: 204, data: null });
  });
});
