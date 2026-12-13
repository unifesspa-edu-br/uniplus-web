import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { RetificacaoDoProcessoApi } from './retificacao-do-processo.api';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const IDENTIFICADOR = 'processo-ficticio';
const ROTA = `${BASE}/api/selecao/processos-seletivos/${IDENTIFICADOR}/retificacoes/analise`;
const ETAG = 'W/"versao:1"';
const CORPO = {
  configuracao: { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 } as const,
  ciclosNovos: [],
  periodoInscricaoInicio: '2027-01-01T00:00:00Z',
  periodoInscricaoFim: '2027-01-30T00:00:00Z',
  ato: { tipoAtoCodigo: 'PORTARIA' },
};

describe('análise da retificação', () => {
  let api: RetificacaoDoProcessoApi;
  let controle: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(RetificacaoDoProcessoApi);
    controle = TestBed.inject(HttpTestingController);
  });
  afterEach(() => controle.verify());

  it('envia o corpo e a versão publicada sem chave de idempotência', async () => {
    const chamada = firstValueFrom(api.analisar(IDENTIFICADOR, CORPO, ETAG));
    const requisicao = controle.expectOne(ROTA);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.headers.get('Accept')).toBe('application/json');
    expect(requisicao.request.headers.get('If-Match')).toBe(ETAG);
    expect(requisicao.request.headers.has('Idempotency-Key')).toBe(false);
    expect(requisicao.request.body).toEqual(CORPO);
    requisicao.flush({ partesAlteradas: [], errors: [] });
    await chamada;
  });

  it.each([
    { partesAlteradas: [], errors: [] },
    {
      partesAlteradas: [{ codigo: 'DATAS', nome: 'Datas', ponteiro: '/datas' }],
      errors: [
        {
          field: '/datas',
          code: 'invalida',
          message: 'Corrija a data.',
          identificadores: [{ lista: 'etapas', identificador: 'etapa-ficticia' }],
        },
      ],
    },
  ])('devolve a análise em sucesso: %j', async (resposta) => {
    const chamada = firstValueFrom(api.analisar(IDENTIFICADOR, CORPO, ETAG));
    controle.expectOne(ROTA).flush(resposta);
    const resultado = await chamada;
    expect(resultado.ok).toBe(true);
    if (resultado.ok) expect(resultado.data).toEqual(resposta);
  });

  it.each([
    [412, 'precondicao_falhou'],
    [428, 'precondicao_requerida'],
    [403, 'impedido_por_inscricao_no_processo'],
    [503, 'geo_indisponivel'],
  ])('preserva status %s e código %s', async (status, code) => {
    const chamada = firstValueFrom(api.analisar(IDENTIFICADOR, CORPO, ETAG));
    controle
      .expectOne(ROTA)
      .flush(
        { type: 'about:blank', title: 'Recusado', status, code, traceId: '' },
        { status, statusText: 'Recusado', headers: { 'Content-Type': 'application/problem+json' } },
      );
    const resultado = await chamada;
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.status).toBe(status);
      expect(resultado.problem.code).toBe(code);
    }
  });
});
