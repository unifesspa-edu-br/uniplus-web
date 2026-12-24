import { provideHttpClient, withInterceptors, type HttpParams } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';

import { IndicacaoDaBancaApi } from './indicacao-da-banca.api';
import { resumoDasConvocacoesRequest } from './indicacao-da-banca.request';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const LOCAL = { processoId: 'processo', faseId: 'fase', chamadaId: 'chamada' };
const CHAMADA = `${BASE}/api/selecao/processos-seletivos/processo/fases/fase/chamadas/chamada`;

const FASE = `${BASE}/api/selecao/processos-seletivos/processo/fases/fase`;
const SEM_FILTROS = {
  chamadaId: null,
  bancaId: null,
  modalidade: null,
  curso: null,
  cidadeDoLocalDeOferta: null,
};
const CONSULTA = `${FASE}/convocacoes-da-analise/consulta`;

describe('IndicacaoDaBancaApi', () => {
  let api: IndicacaoDaBancaApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(IndicacaoDaBancaApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const consulta = {
    ...SEM_FILTROS,
    analiseId: 'analise',
    situacao: null,
    tipoDeDeficiencia: null,
    busca: 'maria',
  };

  it('consulta por POST, com a busca no corpo e nunca no endereço', () => {
    void firstValueFrom(api.consultarConvocacoes(LOCAL, consulta, { limit: 20 }));

    const { request } = http.expectOne((pedido) => pedido.url === CONSULTA);
    expect(request.method).toBe('POST');
    expect(request.body).toEqual(consulta);
    expect(request.urlWithParams).not.toContain('maria');
    expect(request.urlWithParams).toContain('include_total=true');
    expect(request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'convocacao-da-analise',
      version: 1,
    });
    expect(request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('não pede o total na página seguinte', () => {
    const janela = { cursor: 'seguinte', direction: 'next' as const };
    void firstValueFrom(api.consultarConvocacoes(LOCAL, consulta, janela));

    const { request } = http.expectOne((pedido) => pedido.url === CONSULTA);
    expect(request.urlWithParams).not.toContain('include_total');
  });

  it('indica com a chave de idempotência do contexto', () => {
    const corpo = { analiseId: 'analise', bancaId: 'banca', convocacaoIds: ['convocacao'] };
    void firstValueFrom(api.indicar(LOCAL, corpo, withIdempotencyKey('chave')));

    const pedido = http.expectOne(`${CHAMADA}/indicacoes-de-banca`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(corpo);
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
  });
});

describe('resumoDasConvocacoesRequest', () => {
  it('leva só a análise e os filtros em uso', () => {
    const filtros = { ...SEM_FILTROS, chamadaId: 'chamada', curso: 'Física' };

    const pedido = resumoDasConvocacoesRequest(BASE, LOCAL, 'analise', filtros);

    expect(pedido.url).toBe(`${FASE}/convocacoes-da-analise/resumo`);
    const params = pedido.params as HttpParams;
    expect(params.keys().sort()).toEqual(['analiseId', 'chamadaId', 'curso']);
  });
});
