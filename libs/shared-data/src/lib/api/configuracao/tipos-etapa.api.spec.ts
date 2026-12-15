import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ApiResult,
  apiResultInterceptor,
  buildVendorMimeAccept,
  isApiOk,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { TipoEtapaDto, TiposEtapaApi } from './tipos-etapa.api';
import { CONFIGURACAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';

const provaObjetiva: TipoEtapaDto = {
  id: '01960000-0000-7000-0000-0000000000b1',
  codigo: 'PROVA_OBJETIVA',
  nome: 'Prova Objetiva',
  descricao: null,
  ativo: true,
  avaliacao: {
    admitePontuacao: true,
    admiteEliminacao: true,
    notaDeOrigemNoEnem: false,
    exigeCorrecaoIndependente: false,
    admiteConferencia: false,
    conceitosAdmitidos: [],
  },
  criadoEm: '2026-08-30T12:00:00Z',
};

describe('TiposEtapaApi', () => {
  let api: TiposEtapaApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(TiposEtapaApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('listar() faz GET com limit e Accept tipo-etapa v1', async () => {
    const promise = firstValueFrom(api.listar({ limit: 50 }));
    const req = controller.expectOne(`${BASE}/api/configuracao/tipos-etapa?limit=50`);

    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('tipo-etapa', 1));
    req.flush([provaObjetiva]);

    const result = (await promise) as ApiResult<readonly TipoEtapaDto[]>;
    expect(isApiOk(result)).toBe(true);
    if (result.ok) expect(result.data).toEqual([provaObjetiva]);
  });

  it('listar() repassa o cursor opaco sem decodificá-lo', async () => {
    const cursor = 'aes-gcm:V2l0aCtwbHVzL3NpZ25zPT0=';
    const promise = firstValueFrom(api.listar({ cursor, direction: 'prev' }));
    const req = controller.expectOne(
      (request) => request.url === `${BASE}/api/configuracao/tipos-etapa`,
    );

    expect(req.request.params.get('cursor')).toBe(cursor);
    expect(req.request.params.get('direction')).toBe('prev');
    expect(req.request.params.has('limit')).toBe(false);
    req.flush([provaObjetiva]);
    await promise;
  });

  it('criar() faz POST no recurso administrativo com Idempotency-Key e Accept JSON', async () => {
    const promise = firstValueFrom(
      api.criar(
        {
          codigo: 'ANALISE_SOCIOECONOMICA',
          nome: 'Análise socioeconômica',
          avaliacao: {
            admitePontuacao: false,
            admiteEliminacao: true,
            exigeCorrecaoIndependente: false,
            admiteConferencia: false,
            conceitosAdmitidos: [],
          },
          descricao: null,
        },
        withIdempotencyKey('k'),
      ),
    );

    const req = controller.expectOne(`${BASE}/api/configuracao/admin/tipos-etapa`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe('k');
    expect(req.request.headers.get('Accept')).toBe('application/json');
    expect(req.request.body).toMatchObject({
      avaliacao: { admitePontuacao: false, admiteEliminacao: true },
    });
    req.flush(provaObjetiva.id, { status: 201, statusText: 'Created' });

    expect(isApiOk((await promise) as ApiResult<string>)).toBe(true);
  });

  it('atualizar() faz PUT no recurso administrativo sem o campo codigo, que é imutável', async () => {
    const promise = firstValueFrom(
      api.atualizar(
        provaObjetiva.id,
        {
          id: provaObjetiva.id,
          nome: 'Prova Objetiva',
          avaliacao: {
            admitePontuacao: true,
            admiteEliminacao: false,
            exigeCorrecaoIndependente: true,
            admiteConferencia: false,
            conceitosAdmitidos: [],
          },
          descricao: null,
        },
        withIdempotencyKey('k'),
      ),
    );

    const req = controller.expectOne(
      `${BASE}/api/configuracao/admin/tipos-etapa/${provaObjetiva.id}`,
    );
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).not.toHaveProperty('codigo');
    expect(req.request.body).toMatchObject({
      avaliacao: { admiteEliminacao: false, exigeCorrecaoIndependente: true },
    });
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk((await promise) as ApiResult<void>)).toBe(true);
  });

  it('remover() faz DELETE no recurso administrativo', async () => {
    const promise = firstValueFrom(api.remover(provaObjetiva.id));

    const req = controller.expectOne(
      `${BASE}/api/configuracao/admin/tipos-etapa/${provaObjetiva.id}`,
    );
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(isApiOk((await promise) as ApiResult<void>)).toBe(true);
  });

  it('propaga ProblemDetails sem lançar', async () => {
    const promise = firstValueFrom(api.listar());
    const req = controller.expectOne(
      (request) => request.url === `${BASE}/api/configuracao/tipos-etapa`,
    );

    req.flush(
      {
        type: 'https://unifesspa-edu-br.github.io/uniplus-developers/erros/uniplus.configuracao.tipo_etapa.nao_encontrado',
        title: 'Tipo de etapa não encontrado',
        status: 404,
        code: 'uniplus.configuracao.tipo_etapa.nao_encontrado',
        traceId: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
      },
      { status: 404, statusText: 'Not Found' },
    );

    const result = (await promise) as ApiResult<readonly TipoEtapaDto[]>;
    expect(isApiOk(result)).toBe(false);
    if (!result.ok) expect(result.problem.status).toBe(404);
  });
});
