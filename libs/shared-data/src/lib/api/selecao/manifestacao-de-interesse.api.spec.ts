import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  apiResultInterceptor,
  isApiOk,
} from '@uniplus/shared-core/http';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  ComprovanteDaManifestacaoDto,
  ManifestacaoDeInteresseDoCandidatoDto,
} from './manifestacao-de-interesse.contrato';
import {
  ManifestacoesDeInteresseApi,
  manifestacaoDoCandidatoRequest,
} from './manifestacao-de-interesse.api';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const PROCESSO_ID = '01960000-0000-7000-8000-000000000001';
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
