import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { RetificacaoDoProcessoApi } from './retificacao-do-processo.api';
import type { operations } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const IDENTIFICADOR = 'processo-ficticio';
const ROTA = `${BASE}/api/selecao/processos-seletivos/${IDENTIFICADOR}/retificacoes/analise`;
const ETAG = '"versao:1"';
type ErroDaAnalise =
  operations['AnalisarRetificacao']['responses'][503]['content']['application/problem+json'];
type RespostaDaAnalise =
  operations['AnalisarRetificacao']['responses'][200]['content']['application/vnd.uniplus.analise-da-retificacao.v1+json'];
const CORPO = {
  configuracao: { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 } as const,
  ciclosNovos: [],
  periodoInscricaoInicio: '2027-01-01T00:00:00Z',
  periodoInscricaoFim: '2027-01-30T00:00:00Z',
  ato: { tipoAtoCodigo: 'PORTARIA' },
} satisfies operations['AnalisarRetificacao']['requestBody']['content']['application/json'];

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
    expect(requisicao.request.headers.get('Accept')).toContain(
      'application/vnd.uniplus.analise-da-retificacao.v1+json',
    );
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
          type: 'https://unifesspa-edu-br.github.io/uniplus-developers/erros/invalida',
          message: 'Corrija a data.',
          identificadores: [{ lista: 'etapas', identificador: 'etapa-ficticia' }],
        },
      ],
    },
  ] satisfies RespostaDaAnalise[])('devolve a análise em sucesso: %j', async (resposta) => {
    const chamada = firstValueFrom(api.analisar(IDENTIFICADOR, CORPO, ETAG));
    controle.expectOne(ROTA).flush(resposta);
    const resultado = await chamada;
    expect(resultado.ok).toBe(true);
    if (resultado.ok) expect(resultado.data).toEqual(resposta);
  });

  it.each([
    [412, 'uniplus.selecao.precondicao_falhou'],
    [428, 'uniplus.selecao.precondicao_requerida'],
    [403, 'uniplus.auth.impedido_por_inscricao_no_processo'],
    [503, 'uniplus.selecao.conferencia_endereco_geo.geo_indisponivel'],
  ])('preserva status %s e código %s', async (status, code) => {
    const chamada = firstValueFrom(api.analisar(IDENTIFICADOR, CORPO, ETAG));
    const problema: ErroDaAnalise = {
      type: 'about:blank',
      title: 'Recusado',
      status,
      code,
      traceId: '',
    };
    controle.expectOne(ROTA).flush(problema, {
      status,
      statusText: 'Recusado',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    const resultado = await chamada;
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.status).toBe(status);
      expect(resultado.problem.code).toBe(code);
    }
  });
});
