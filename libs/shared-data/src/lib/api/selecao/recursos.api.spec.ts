import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, type Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  apiResultInterceptor,
  buildVendorMimeAccept,
  isApiOk,
  type ApiResult,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';

import { RecursosDaInscricaoApi, type IdentificacaoDoRecurso } from './recursos.api';
import type { RecursoRequest } from './recursos.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const PROCESSO = '0199e000-0000-7000-8000-0000000000d1';
const PRAZO = '0199e000-0000-7000-8000-0000000000f1';
const IDENTIFICACAO: IdentificacaoDoRecurso = {
  processoSeletivoId: PROCESSO,
  prazoDeRecursoId: PRAZO,
};
const RECURSOS = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}/inscricao/recursos`;
const RECURSO = `${RECURSOS}/${PRAZO}`;
const ETAG = '"recurso-1:2"';
const REQUEST: RecursoRequest = { decisoes: [], respostas: {}, grupos: null, aceites: [] };

describe('RecursosDaInscricaoApi', () => {
  let api: RecursosDaInscricaoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(RecursosDaInscricaoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  type Leitura = readonly [
    nome: string,
    ler: () => Observable<ApiResult<unknown>>,
    rota: string,
    recurso: string,
  ];

  it.each<Leitura>([
    ['a lista', () => api.listar(PROCESSO), RECURSOS, 'recursos-da-inscricao'],
    [
      'o formulário',
      () => api.obterFormulario(IDENTIFICACAO),
      `${RECURSO}/formulario`,
      'formulario-do-recurso',
    ],
    ['a última versão', () => api.obter(IDENTIFICACAO), RECURSO, 'recurso'],
    [
      'as versões',
      () => api.listarVersoes(IDENTIFICACAO),
      `${RECURSO}/versoes`,
      'versoes-do-recurso',
    ],
    [
      'o comprovante de uma versão',
      () => api.obterComprovante(IDENTIFICACAO, 2),
      `${RECURSO}/versoes/2`,
      'comprovante-do-recurso',
    ],
  ])('lê %s por GET no media type próprio', async (_, ler, rota, recurso) => {
    const promessa = firstValueFrom(ler());

    const req = controller.expectOne(rota);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept(recurso, 1));
    req.flush({});
    await promessa;
  });

  it('entrega a quem lê a última versão o ETag do cabeçalho', async () => {
    const promessa = firstValueFrom(api.obter(IDENTIFICACAO));

    controller
      .expectOne(RECURSO)
      .flush({ versao: 2 }, { headers: new HttpHeaders({ ETag: ETAG }) });
    const resultado = await promessa;

    expect(isApiOk(resultado) && resultado.headers.get('ETag')).toBe(ETAG);
  });

  it('apresenta por POST com a Idempotency-Key de quem chama, sem If-Match', async () => {
    const promessa = firstValueFrom(
      api.apresentar(IDENTIFICACAO, REQUEST, withIdempotencyKey('apresentar-1')),
    );

    const req = controller.expectOne(RECURSO);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(REQUEST);
    expect(req.request.headers.get('Idempotency-Key')).toBe('apresentar-1');
    expect(req.request.headers.has('If-Match')).toBe(false);
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('recibo-do-recurso', 1));
    req.flush({}, { status: 201, statusText: 'Created' });
    expect(await promessa).toMatchObject({ ok: true, status: 201 });
  });

  it('altera por PUT com o ETag no If-Match e a Idempotency-Key de quem chama', async () => {
    const promessa = firstValueFrom(
      api.alterar(IDENTIFICACAO, REQUEST, ETAG, withIdempotencyKey('alterar-1')),
    );

    const req = controller.expectOne(RECURSO);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(REQUEST);
    expect(req.request.headers.get('If-Match')).toBe(ETAG);
    expect(req.request.headers.get('Idempotency-Key')).toBe('alterar-1');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('recibo-do-recurso', 1));
    req.flush({});
    await promessa;
  });

  it('codifica os identificadores no endereço', async () => {
    const promessa = firstValueFrom(
      api.obter({ processoSeletivoId: 'p 1', prazoDeRecursoId: 'r/1' }),
    );

    const req = controller.expectOne(
      `${BASE}/api/selecao/processos-seletivos/p%201/inscricao/recursos/r%2F1`,
    );
    expect(req.request.method).toBe('GET');
    req.flush({});
    await promessa;
  });
});
