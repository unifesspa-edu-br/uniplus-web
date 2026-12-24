import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ModoDeDistribuicaoCodigo } from './modo-de-distribuicao.contrato';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
  buildVendorMimeAccept,
} from '@uniplus/shared-core/http';

import type { LocalDaBanca } from './composicao-das-bancas.contrato';
import { ModoDeDistribuicaoApi } from './modo-de-distribuicao.api';
import { analisesComBancasRequest } from './modo-de-distribuicao.request';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const PROCESSO = '01960000-0000-7000-0000-000000000001';
const FASE = '01960000-0000-7000-0000-000000000002';
const ETAPA = '01960000-0000-7000-0000-000000000003';
const BANCA = '01960000-0000-7000-0000-000000000004';

const DA_FASE: LocalDaBanca = { processoId: PROCESSO, faseId: FASE, etapaId: null, bancaId: BANCA };
const DA_ETAPA: LocalDaBanca = { ...DA_FASE, etapaId: ETAPA };

const RAIZ = `${BASE}/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}`;
const MODO_DA_FASE = `${RAIZ}/bancas/${BANCA}/forma-de-encaminhamento`;
const MODO_DA_ETAPA = `${RAIZ}/etapas/${ETAPA}/bancas/${BANCA}/forma-de-encaminhamento`;

describe('ModoDeDistribuicaoApi', () => {
  let api: ModoDeDistribuicaoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(ModoDeDistribuicaoApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each([
    { banca: DA_FASE, rota: MODO_DA_FASE },
    { banca: DA_ETAPA, rota: MODO_DA_ETAPA },
  ])('lê o modo na rota da banca ($rota)', ({ banca, rota }) => {
    void firstValueFrom(api.obter(banca));

    const pedido = http.expectOne(rota);
    expect(pedido.request.method).toBe('GET');
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('forma-de-encaminhamento', 1),
    );
  });

  it('define o modo com a revisão em If-Match e sem chave de idempotência', () => {
    void firstValueFrom(
      api.definir(DA_ETAPA, { formaDeEncaminhamento: ModoDeDistribuicaoCodigo.AUTOMATICA }, '"2"'),
    );

    const pedido = http.expectOne(MODO_DA_ETAPA);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual({
      formaDeEncaminhamento: ModoDeDistribuicaoCodigo.AUTOMATICA,
    });
    expect(pedido.request.headers.get('If-Match')).toBe('"2"');
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(false);
  });
});

describe('analisesComBancasRequest', () => {
  it('lê as análises da fase pelo tipo de mídia da lista, com a recusa 403 na tela', () => {
    const pedido = analisesComBancasRequest(BASE, { processoId: PROCESSO, faseId: FASE });

    expect(pedido.url).toBe(`${RAIZ}/analises-com-bancas`);
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'analises-com-bancas',
      version: 1,
    });
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });
});
