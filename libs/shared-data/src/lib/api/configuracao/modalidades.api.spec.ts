import {
  AcaoQuandoIndeferidoCodigo,
  ComposicaoVagasCodigo,
  NaturezaLegalCodigo,
  RegraRemanejamentoCodigo,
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
import { ModalidadeDto, ModalidadesApi } from './modalidades.api';
import { OperadorCodigo } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const ID = '01960000-0000-7000-0000-0000000000a1';

const modalidadeSeed: ModalidadeDto = {
  id: ID,
  codigo: 'LB_PPI',
  legalFixa: true,
  nome: 'Escola pública, renda de até 1 salário mínimo por pessoa, pretos, pardos e indígenas',
  descricao: 'Cota PPI baixa renda',
  naturezaLegal: valorDeTeste(NaturezaLegalCodigo.COTA_RESERVADA),
  composicaoVagas: valorDeTeste(ComposicaoVagasCodigo.DENTRO_DA_RESERVA_LEGAL),
  composicaoOrigem: null,
  remanejamento: {
    regra: valorDeTeste(RegraRemanejamentoCodigo.SEGUE_ORDEM_DE_REMANEJAMENTO),
    destino: null,
    par: null,
    fallback: null,
  },
  regraDeAplicabilidade: [
    [
      {
        dado: 'COR_RACA',
        operador: valorDeTeste(OperadorCodigo.ALGUM_DE),
        valor: ['PRETA', 'PARDA', 'INDIGENA'],
      },
    ],
  ],
  acaoQuandoIndeferido: valorDeTeste(AcaoQuandoIndeferidoCodigo.RETIRA_A_MODALIDADE),
  baseLegal: 'Lei 12.711/2012, art. 1º',
  criadoEm: '2026-07-03T12:00:00Z',
};

describe('ModalidadesApi', () => {
  let api: ModalidadesApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(ModalidadesApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('listar() faz GET /api/configuracao/modalidades com limit e Accept versionado', async () => {
    const promise = firstValueFrom(api.listar({ limit: 50 }));
    const req = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/modalidades`);
    expect(req.request.params.get('limit')).toBe('50');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('modalidade', 1));
    req.flush([modalidadeSeed]);
    const result = (await promise) as ApiResult<readonly ModalidadeDto[]>;
    expect(isApiOk(result)).toBe(true);
  });

  it('listar() com cursor envia cursor + direction e omite limit', async () => {
    const promise = firstValueFrom(api.listar({ cursor: 'abc', direction: 'prev' }));
    const req = controller.expectOne((r) => r.url === `${BASE}/api/configuracao/modalidades`);
    expect(req.request.params.get('cursor')).toBe('abc');
    expect(req.request.params.get('direction')).toBe('prev');
    expect(req.request.params.has('limit')).toBe(false);
    req.flush([modalidadeSeed]);
    await promise;
  });

  it('atualizar envia a solicitação para a modalidade indicada', async () => {
    const promise = firstValueFrom(
      api.atualizar(ID, { id: ID, nome: 'Modalidade' }, withIdempotencyKey('k')),
    );
    const req = controller.expectOne(`${BASE}/api/configuracao/admin/modalidades/${ID}`);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await promise;
  });

  it('atualizar usa o método PUT', async () => {
    const promise = firstValueFrom(
      api.atualizar(ID, { id: ID, nome: 'Modalidade' }, withIdempotencyKey('k')),
    );
    const req = controller.expectOne(`${BASE}/api/configuracao/admin/modalidades/${ID}`);
    expect(req.request.method).toBe('PUT');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await promise;
  });

  it('atualizar envia somente os campos permitidos no corpo', async () => {
    const command = { id: ID, nome: 'Modalidade', descricao: 'Descrição', baseLegal: 'Lei' };
    const promise = firstValueFrom(api.atualizar(ID, command, withIdempotencyKey('k')));
    const req = controller.expectOne(`${BASE}/api/configuracao/admin/modalidades/${ID}`);
    expect(req.request.body).toEqual({
      id: ID,
      nome: 'Modalidade',
      descricao: 'Descrição',
      baseLegal: 'Lei',
    });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await promise;
  });

  it('atualizar envia a chave de idempotência', async () => {
    const promise = firstValueFrom(
      api.atualizar(ID, { id: ID, nome: 'Modalidade' }, withIdempotencyKey('k')),
    );
    const req = controller.expectOne(`${BASE}/api/configuracao/admin/modalidades/${ID}`);
    expect(req.request.headers.get('Idempotency-Key')).toBe('k');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await promise;
  });
});
