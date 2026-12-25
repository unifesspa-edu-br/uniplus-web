import { provideHttpClient, withInterceptors } from '@angular/common/http';
import type { HttpContext } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
  buildVendorMimeAccept,
} from '@uniplus/shared-core/http';
import { ConvocadosDaAvaliacaoBiopsicossocialApi } from './convocados-da-avaliacao-biopsicossocial.api';
import {
  chamadasDosConvocadosRequest,
  resumoDosConvocadosRequest,
} from './convocados-da-avaliacao-biopsicossocial.request';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const PROCESSO = '01960000-0000-7000-0000-000000000001';
const CHAMADA = '01960000-0000-7000-0000-000000000002';
const DO_PROCESSO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}`;
const DA_CHAMADA = `${DO_PROCESSO}/chamadas/${CHAMADA}/convocados-da-avaliacao-biopsicossocial`;
const LOCAL = { processoId: PROCESSO, chamadaId: CHAMADA };

describe('consulta dos convocados para a avaliação biopsicossocial', () => {
  let api: ConvocadosDaAvaliacaoBiopsicossocialApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(ConvocadosDaAvaliacaoBiopsicossocialApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it.each([
    [
      chamadasDosConvocadosRequest(BASE, PROCESSO),
      `${DO_PROCESSO}/convocados-da-avaliacao-biopsicossocial/chamadas`,
      'chamadas-da-avaliacao-biopsicossocial',
    ],
    [
      resumoDosConvocadosRequest(BASE, LOCAL),
      `${DA_CHAMADA}/resumo`,
      'resumo-dos-convocados-da-avaliacao-biopsicossocial',
    ],
  ])('monta a leitura %# pelo tipo de mídia do recurso', ({ url, context }, esperado, recurso) => {
    const contexto = context as HttpContext;

    expect(url).toBe(esperado);
    expect(contexto.get(VENDOR_MIME_TOKEN)).toEqual({ resource: recurso, version: 1 });
    expect(contexto.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('consultar() leva o nome e os filtros no corpo e pede o total na primeira página', () => {
    const consulta = { busca: 'maria', tipoDeDeficiencia: 'DEFICIENCIA_AUDITIVA' };

    api.consultar(LOCAL, consulta, { limit: 20 }).subscribe();

    const pedido = controller.expectOne((req) => req.url === `${DA_CHAMADA}/consulta`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(consulta);
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('convocado-da-avaliacao-biopsicossocial', 1),
    );
    expect(pedido.request.urlWithParams).not.toContain('maria');
    expect(pedido.request.params.get('limit')).toBe('20');
    expect(pedido.request.params.get('include_total')).toBe('true');
    expect(pedido.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    pedido.flush([]);
  });

  it('consultar() segue o cursor sem pedir o total outra vez', () => {
    api.consultar(LOCAL, {}, { cursor: 'abc', direction: 'next' }).subscribe();

    const pedido = controller.expectOne((req) => req.url === `${DA_CHAMADA}/consulta`);
    expect(pedido.request.params.get('cursor')).toBe('abc');
    expect(pedido.request.params.has('include_total')).toBe(false);
    pedido.flush([]);
  });
});
