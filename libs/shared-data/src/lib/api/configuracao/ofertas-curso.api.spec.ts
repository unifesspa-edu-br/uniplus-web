import {
  FormatoPedagogicoCodigo,
  ProgramaDeOfertaCodigo,
  RegimeDeFuncionamentoCodigo,
  RegimeDeTurnoCodigo,
  TurnoOfertaCodigo,
} from './schema';
import { valorDeTeste } from './vocabularios.testing';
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
import { CriarOfertaCursoCommand, OfertaCursoDto, OfertasCursoApi } from './ofertas-curso.api';
import { CONFIGURACAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const ID = '01960000-0000-7000-0000-0000000000d1';
const CURSO_ID = '01960000-0000-7000-0000-0000000000c1';
const LOCAL_ID = '01960000-0000-7000-0000-0000000000e1';
const UNIDADE_ID = '01960000-0000-7000-0000-0000000000f1';

const ofertaSeed: OfertaCursoDto = {
  id: ID,
  codigo: 'ENG_CIVIL_MARABA',
  cursoId: CURSO_ID,
  localOfertaId: LOCAL_ID,
  unidadeOfertante: {
    origemId: UNIDADE_ID,
    sigla: 'IGE',
    nome: 'Instituto de Geociências e Engenharias',
    tipo: 'Instituto',
  },
  programaDeOferta: valorDeTeste(ProgramaDeOfertaCodigo.REGULAR),
  formatoPedagogico: valorDeTeste(FormatoPedagogicoCodigo.PRESENCIAL),
  regimeDeFuncionamento: valorDeTeste(RegimeDeFuncionamentoCodigo.EXTENSIVO),
  regimeDeTurno: valorDeTeste(RegimeDeTurnoCodigo.REGULAR),
  turnos: [valorDeTeste(TurnoOfertaCodigo.MATUTINO)],
  codigoEmec: '123456',
  codigoNoSistemaAcademico: null,
  identificadorDoCursoNoSistemaAcademico: null,
  vagasAnuaisAutorizadas: 40,
  baseLegal: null,
  atoAutorizacaoMec: null,
  criadoEm: '2026-06-10T12:00:00Z',
};

const criarCommand: CriarOfertaCursoCommand = {
  codigo: 'ENG_CIVIL_MARABA',
  cursoId: CURSO_ID,
  localOfertaId: LOCAL_ID,
  unidadeOfertanteOrigemId: UNIDADE_ID,
  programaDeOferta: ProgramaDeOfertaCodigo.REGULAR,
  formatoPedagogico: FormatoPedagogicoCodigo.PRESENCIAL,
  regimeDeFuncionamento: RegimeDeFuncionamentoCodigo.EXTENSIVO,
  regimeDeTurno: RegimeDeTurnoCodigo.REGULAR,
  turnos: [TurnoOfertaCodigo.MATUTINO],
  codigoEmec: '123456',
  vagasAnuaisAutorizadas: 40,
};

describe('OfertasCursoApi', () => {
  let api: OfertasCursoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(OfertasCursoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('listar() faz GET /api/configuracao/ofertas-curso com limit e Accept versionado', async () => {
    const promise = firstValueFrom(api.listar({ limit: 50 }));
    const req = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(req.request.params.get('limit')).toBe('50');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('oferta-curso', 1));
    req.flush([ofertaSeed]);
    const result = (await promise) as ApiResult<readonly OfertaCursoDto[]>;
    expect(isApiOk(result)).toBe(true);
  });

  it('listar() com cursor envia cursor + direction e omite limit', async () => {
    const promise = firstValueFrom(api.listar({ cursor: 'abc', direction: 'prev' }));
    const req = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(req.request.params.get('cursor')).toBe('abc');
    expect(req.request.params.get('direction')).toBe('prev');
    expect(req.request.params.has('limit')).toBe(false);
    req.flush([ofertaSeed]);
    await promise;
  });

  it('listar({ cursoId }) inclui o filtro cursoId na 1ª página (api#755)', async () => {
    const promise = firstValueFrom(api.listar({ cursoId: CURSO_ID, limit: 50 }));
    const req = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(req.request.params.get('cursoId')).toBe(CURSO_ID);
    expect(req.request.params.get('limit')).toBe('50');
    req.flush([ofertaSeed]);
    await promise;
  });

  it('listar({ cursoId, cursor }) reanexa cursoId junto do cursor', async () => {
    const promise = firstValueFrom(
      api.listar({ cursoId: CURSO_ID, cursor: 'abc', direction: 'next' }),
    );
    const req = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(req.request.params.get('cursoId')).toBe(CURSO_ID);
    expect(req.request.params.get('cursor')).toBe('abc');
    expect(req.request.params.get('direction')).toBe('next');
    req.flush([ofertaSeed]);
    await promise;
  });

  it('listar({ q }) envia o termo (trim) em toda página, junto do cursor', async () => {
    const pagina1 = firstValueFrom(api.listar({ q: '  Direito  ', limit: 25 }));
    const r1 = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(r1.request.params.get('q')).toBe('Direito');
    r1.flush([ofertaSeed]);
    await pagina1;

    const pagina2 = firstValueFrom(api.listar({ q: 'Direito', cursor: 'abc', direction: 'next' }));
    const r2 = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(r2.request.params.get('q')).toBe('Direito');
    expect(r2.request.params.get('cursor')).toBe('abc');
    r2.flush([ofertaSeed]);
    await pagina2;
  });

  it('listar({ sort }) envia sort só na 1ª página; o cursor carrega a ordenação assinada', async () => {
    const pagina1 = firstValueFrom(
      api.listar({ sort: 'cursoNome,unidadeOfertanteSigla', limit: 25 }),
    );
    const r1 = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(r1.request.params.get('sort')).toBe('cursoNome,unidadeOfertanteSigla');
    r1.flush([ofertaSeed]);
    await pagina1;

    const pagina2 = firstValueFrom(
      api.listar({ sort: 'cursoNome', cursor: 'abc', direction: 'next' }),
    );
    const r2 = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(r2.request.params.has('sort')).toBe(false);
    r2.flush([ofertaSeed]);
    await pagina2;
  });

  it('listar() sem sort não envia o parâmetro — a apresentação padrão consome a ordem alfabética da API', async () => {
    const promise = firstValueFrom(api.listar({ limit: 25 }));
    const req = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/ofertas-curso`);
    expect(req.request.params.has('sort')).toBe(false);
    req.flush([ofertaSeed]);
    await promise;
  });

  it('obter() faz GET /api/configuracao/ofertas-curso/{id}', async () => {
    const promise = firstValueFrom(api.obter(ID));
    const req = controller.expectOne(`${BASE}/api/configuracao/ofertas-curso/${ID}`);
    expect(req.request.method).toBe('GET');
    req.flush(ofertaSeed);
    const result = (await promise) as ApiResult<OfertaCursoDto>;
    expect(isApiOk(result)).toBe(true);
  });

  it('criar() envia unidadeOfertanteOrigemId (não unidadeOfertanteId) com Idempotency-Key', async () => {
    const promise = firstValueFrom(api.criar(criarCommand, withIdempotencyKey('k')));
    const req = controller.expectOne(`${BASE}/api/configuracao/admin/ofertas-curso`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.unidadeOfertanteOrigemId).toBe(UNIDADE_ID);
    expect(req.request.headers.get('Idempotency-Key')).toBe('k');
    expect(req.request.headers.get('Accept')).toBe('application/json');
    req.flush(ID, { status: 201, statusText: 'Created' });
    const result = (await promise) as ApiResult<string>;
    expect(isApiOk(result)).toBe(true);
  });

  it('atualizar() não envia cursoId/localOfertaId/unidadeOfertanteOrigemId (imutáveis pós-criação)', async () => {
    const promise = firstValueFrom(
      api.atualizar(
        ID,
        {
          id: ID,
          codigo: 'ENG_CIVIL_MARABA',
          programaDeOferta: ProgramaDeOfertaCodigo.REGULAR,
          formatoPedagogico: FormatoPedagogicoCodigo.PRESENCIAL,
          regimeDeFuncionamento: RegimeDeFuncionamentoCodigo.EXTENSIVO,
          regimeDeTurno: RegimeDeTurnoCodigo.REGULAR,
          turnos: [TurnoOfertaCodigo.MATUTINO],
          codigoEmec: '123456',
          vagasAnuaisAutorizadas: 40,
        },
        withIdempotencyKey('k'),
      ),
    );
    const req = controller.expectOne(`${BASE}/api/configuracao/admin/ofertas-curso/${ID}`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.cursoId).toBeUndefined();
    expect(req.request.body.localOfertaId).toBeUndefined();
    expect(req.request.body.unidadeOfertanteOrigemId).toBeUndefined();
    req.flush(null, { status: 204, statusText: 'No Content' });
    const result = (await promise) as ApiResult<void>;
    expect(isApiOk(result)).toBe(true);
  });

  it('remover() faz DELETE /api/configuracao/admin/ofertas-curso/{id}', async () => {
    const promise = firstValueFrom(api.remover(ID));
    const req = controller.expectOne(`${BASE}/api/configuracao/admin/ofertas-curso/${ID}`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    const result = (await promise) as ApiResult<void>;
    expect(isApiOk(result)).toBe(true);
  });
});
