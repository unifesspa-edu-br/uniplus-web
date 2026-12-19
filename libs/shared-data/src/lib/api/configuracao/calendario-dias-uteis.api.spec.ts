import { AbrangenciaCodigo } from './schema';
import { valorDeTeste } from './vocabularios.testing';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { apiResultInterceptor, buildVendorMimeAccept, isApiOk } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import {
  CalendarioDiasUteisApi,
  CriarCalendarioDiasUteisCommand,
  DiaNaoUtilCommandItem,
  DiaNaoUtilDto,
} from './calendario-dias-uteis.api';
import { CONFIGURACAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const CALENDARIO_ID = '019f41cf-69fd-759a-ac6d-09acabc1b027';
const IDEMPOTENCY_KEY = '019f41cf-69fd-759a-ac6d-09acabc1b0ff';

/**
 * Âncoras de contrato: os literais abaixo são tipados pelos aliases do
 * `schema.ts` gerado. Se o snapshot municipal (ADR-0090) sair da resposta do
 * contrato ou deixar de ser obrigatório, o `typecheck` quebra aqui — é o gate contra um DTO
 * manual divergir do OpenAPI committed.
 */
const itemMunicipal: DiaNaoUtilCommandItem = {
  abrangencia: AbrangenciaCodigo.MUNICIPAL,
  municipioIbge: '1504208',
  municipioNome: 'Marabá',
  municipioUf: 'PA',
  uf: null,
  data: '2026-04-05',
  descricao: 'Aniversário de Marabá',
};

const diaMunicipal: DiaNaoUtilDto = {
  id: '019f41cf-69fd-759a-ac6d-09acabc1b100',
  abrangencia: valorDeTeste(AbrangenciaCodigo.MUNICIPAL),
  municipioIbge: '1504208',
  municipioNome: 'Marabá',
  municipioUf: 'PA',
  uf: null,
  data: '2026-04-05',
  descricao: 'Aniversário de Marabá',
};

const comandoValido: CriarCalendarioDiasUteisCommand = {
  versaoDoCalendario: '2026.1',
  inicioDaCobertura: '2026-01-01',
  fimDaCobertura: '2026-12-31',
  diasNaoUteis: [itemMunicipal],
};

describe('CalendarioDiasUteisApi', () => {
  let api: CalendarioDiasUteisApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(CalendarioDiasUteisApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('listar() faz GET com paginação e Accept versionado', async () => {
    const promise = firstValueFrom(api.listar({ limit: 50 }));

    const req = controller.expectOne(`${BASE}/api/configuracao/calendarios-dias-uteis?limit=50`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('calendario-dias-uteis', 1),
    );
    req.flush([]);

    const result = await promise;
    expect(isApiOk(result)).toBe(true);
  });

  it('exige no contrato o snapshot municipal só na resposta e a abrangência no pedido', () => {
    const baseline = JSON.parse(
      fs.readFileSync(
        path.resolve(__dirname, '../../../../openapi/configuracao.openapi.json'),
        'utf8',
      ),
    ) as {
      components: { schemas: Record<string, { required?: readonly string[] }> };
    };
    const { DiaNaoUtilCommandItem: item, DiaNaoUtilDto: dto } = baseline.components.schemas;

    expect(item.required).toEqual(expect.arrayContaining(['abrangencia', 'data', 'descricao']));
    expect(dto.required).toEqual(
      expect.arrayContaining(['municipioIbge', 'municipioNome', 'municipioUf']),
    );
  });

  it('obter() faz GET com Accept versionado e devolve o snapshot do dia municipal', async () => {
    const promise = firstValueFrom(api.obter(CALENDARIO_ID));

    const req = controller.expectOne(
      `${BASE}/api/configuracao/calendarios-dias-uteis/${CALENDARIO_ID}`,
    );
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('calendario-dias-uteis', 1),
    );
    req.flush({
      id: CALENDARIO_ID,
      versaoDoCalendario: '2026.1',
      vigente: true,
      criadoEm: '2026-08-13T00:00:00Z',
      diasNaoUteis: [diaMunicipal],
    });

    const result = await promise;
    expect(isApiOk(result)).toBe(true);
    if (isApiOk(result)) {
      expect(result.data.diasNaoUteis[0]).toMatchObject({
        municipioIbge: '1504208',
        municipioNome: 'Marabá',
        municipioUf: 'PA',
      });
    }
  });

  it('criar() envia o comando com o snapshot municipal e a Idempotency-Key', async () => {
    const promise = firstValueFrom(api.criar(comandoValido, withIdempotencyKey(IDEMPOTENCY_KEY)));

    const req = controller.expectOne(`${BASE}/api/configuracao/admin/calendarios-dias-uteis`);
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Accept')).toBe('application/json');
    expect(req.request.headers.get('Idempotency-Key')).toBe(IDEMPOTENCY_KEY);
    expect(req.request.body.inicioDaCobertura).toBe('2026-01-01');
    expect(req.request.body.fimDaCobertura).toBe('2026-12-31');
    expect(req.request.body.diasNaoUteis[0]).toMatchObject({
      municipioIbge: '1504208',
      municipioNome: 'Marabá',
      municipioUf: 'PA',
    });
    req.flush(CALENDARIO_ID);

    await promise;
  });

  it('marcarVigente() faz POST sem command e preserva a Idempotency-Key', async () => {
    const promise = firstValueFrom(
      api.marcarVigente(CALENDARIO_ID, withIdempotencyKey(IDEMPOTENCY_KEY)),
    );

    const req = controller.expectOne(
      `${BASE}/api/configuracao/admin/calendarios-dias-uteis/${CALENDARIO_ID}/vigente`,
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe(IDEMPOTENCY_KEY);
    expect(req.request.body).toBeNull();
    req.flush(null, { status: 204, statusText: 'No Content' });

    const result = await promise;
    expect(isApiOk(result)).toBe(true);
  });
});
