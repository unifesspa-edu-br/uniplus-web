import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  apiResultInterceptor,
  isApiOk,
} from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  ComprovanteDaManifestacaoDto,
  ManifestacaoDeInteresseDoCandidatoDto,
} from './manifestacao-de-interesse.contrato';
import {
  ManifestacoesDeInteresseApi,
  manifestacaoDoCandidatoRequest,
  manifestacaoDaFaseRequest,
  manifestacoesDaChamadaRequest,
  prazoDaManifestacaoRequest,
} from './manifestacao-de-interesse.api';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const PROCESSO_ID = '01960000-0000-7000-8000-000000000001';
const FASE_ID = '01960000-0000-7000-8000-000000000002';
const LOCAL = { processoSeletivoId: PROCESSO_ID, faseId: FASE_ID, numeroDaChamada: 2 };
const ROTA = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/fases/${FASE_ID}/chamadas/2`;
const MANIFESTACAO: ManifestacaoDeInteresseDoCandidatoDto = {
  situacaoSemChamada: null,
  curso: null,
  chamadas: [],
};
const COMPROVANTE: ComprovanteDaManifestacaoDto = {
  confirmacaoId: '01960000-0000-7000-8000-000000000003',
  numeroInscricao: '2027-000001',
  processoSeletivoId: PROCESSO_ID,
  nomeDoProcesso: 'Processo fictício',
  numeroDaChamada: 2,
  curso: null,
  confirmadaEm: '2027-03-01T12:00:00Z',
};

describe('manifestação de interesse', () => {
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  function cabecalhoAccept(
    pedido: ReturnType<typeof manifestacaoDoCandidatoRequest>,
    corpo: object,
  ): string | null {
    TestBed.inject(HttpClient).get(pedido.url, { context: pedido.context }).subscribe();
    const enviado = controller.expectOne(pedido.url);
    enviado.flush(corpo, {
      headers: { 'Content-Type': enviado.request.headers.get('Accept') ?? '' },
    });
    return enviado.request.headers.get('Accept');
  }

  const ROTA_DO_CANDIDATO = `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/inscricao/manifestacao-de-interesse`;

  it('consulta a previsão da fase com o tipo de conteúdo próprio', () => {
    const pedido = manifestacaoDaFaseRequest(BASE, PROCESSO_ID, FASE_ID);
    expect(pedido.url).toBe(
      `${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/fases/${FASE_ID}/manifestacao-de-interesse`,
    );
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(false);
    expect(cabecalhoAccept(pedido, { manifestacaoDeInteresse: null })).toBe(
      'application/vnd.uniplus.manifestacao-de-interesse-da-fase.v1+json',
    );
  });

  it('consulta o prazo da chamada sem marcar tratamento de recusa no cliente', () => {
    const pedido = prazoDaManifestacaoRequest(BASE, LOCAL);
    expect(pedido.url).toBe(`${ROTA}/prazo-da-manifestacao`);
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(false);
    expect(cabecalhoAccept(pedido, {})).toBe(
      'application/vnd.uniplus.prazo-da-manifestacao-de-interesse.v1+json',
    );
  });

  it('consulta as confirmações por limite ou cursor e direção', () => {
    const primeira = manifestacoesDaChamadaRequest(BASE, LOCAL, { limit: 50 });
    const seguinte = manifestacoesDaChamadaRequest(BASE, LOCAL, {
      cursor: 'abc',
      direction: 'prev',
    });
    expect(primeira.url).toBe(`${ROTA}/manifestacoes-de-interesse`);
    expect(String(primeira.params)).toBe('limit=50');
    expect(String(seguinte.params)).toBe('cursor=abc&direction=prev');
    expect(primeira.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(false);
    expect(cabecalhoAccept(primeira, [])).toBe(
      'application/vnd.uniplus.manifestacao-de-interesse-da-chamada.v1+json',
    );
  });

  it('define o prazo com as datas e a chave de repetição', async () => {
    const prazo = { inicio: '2027-03-01T11:00:00Z', fim: '2027-03-03T20:59:59Z' };
    const resposta = firstValueFrom(
      TestBed.inject(ManifestacoesDeInteresseApi).definirPrazo(
        LOCAL,
        prazo,
        withIdempotencyKey('chave-do-prazo'),
      ),
    );
    const enviado = controller.expectOne(`${ROTA}/prazo-da-manifestacao`);
    expect(enviado.request.method).toBe('PUT');
    expect(enviado.request.body).toEqual(prazo);
    expect(enviado.request.headers.get('Idempotency-Key')).toBe('chave-do-prazo');
    enviado.flush(null, { status: 204, statusText: 'No Content' });
    expect(isApiOk(await resposta)).toBe(true);
  });

  it('escapa identificadores ao montar o endereço', () => {
    const pedido = prazoDaManifestacaoRequest(BASE, {
      processoSeletivoId: 'processo/1',
      faseId: 'fase 1',
      numeroDaChamada: 2,
    });
    expect(pedido.url).toBe(
      `${BASE}/api/selecao/processos-seletivos/processo%2F1/fases/fase%201/chamadas/2/prazo-da-manifestacao`,
    );
  });

  it('consulta a manifestação de quem está na conta, só pelo processo', () => {
    const pedido = manifestacaoDoCandidatoRequest(BASE, PROCESSO_ID);

    expect(pedido.url).toBe(ROTA_DO_CANDIDATO);
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(false);
    expect(cabecalhoAccept(pedido, MANIFESTACAO)).toBe(
      'application/vnd.uniplus.manifestacao-de-interesse-do-candidato.v1+json',
    );
  });

  it('confirma o interesse na chamada informada, sem chave de repetição', async () => {
    const resposta = firstValueFrom(
      TestBed.inject(ManifestacoesDeInteresseApi).manifestar(PROCESSO_ID, { numeroDaChamada: 2 }),
    );

    const enviado = controller.expectOne(ROTA_DO_CANDIDATO);
    expect(enviado.request.method).toBe('POST');
    expect(enviado.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(false);
    expect(enviado.request.body).toEqual({ numeroDaChamada: 2 });
    expect(enviado.request.headers.has('Idempotency-Key')).toBe(false);
    expect(enviado.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.comprovante-da-manifestacao-de-interesse.v1+json',
    );
    enviado.flush(COMPROVANTE, {
      headers: {
        'Content-Type': 'application/vnd.uniplus.comprovante-da-manifestacao-de-interesse.v1+json',
      },
    });
    expect(isApiOk(await resposta)).toBe(true);
  });
});
