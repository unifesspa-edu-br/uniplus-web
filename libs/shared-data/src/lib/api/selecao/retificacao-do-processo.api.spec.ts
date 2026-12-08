import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor, isApiOk } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { RetificacaoDoProcessoApi, type PedidoDeRetificacao } from './retificacao-do-processo.api';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const ID = '01960000-0000-7000-0000-000000000515';
const ROTA = `${BASE}/api/selecao/processos-seletivos/${ID}/configuracao`;
const ROTA_DA_RETIFICACAO = `${BASE}/api/selecao/processos-seletivos/${ID}/retificacoes`;
const ETAG = 'W/"versao:1"';
const PEDIDO: PedidoDeRetificacao = {
  motivo: 'Correção das datas',
  documentoEditalId: 'documento',
  ato: {
    orgao: 'Reitoria',
    serie: '1',
    ano: 2027,
    dataDoAto: '2027-01-15',
    assinante: 'Reitoria',
    tipoAtoCodigo: 'PORTARIA',
  },
  configuracao: { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
};

describe('RetificacaoDoProcessoApi', () => {
  let api: RetificacaoDoProcessoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(RetificacaoDoProcessoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('lê a versão vigente no tipo de mídia da configuração e devolve o ETag', async () => {
    const chamada = firstValueFrom(api.lerConfiguracaoDaVersao(ID));
    const req = controller.expectOne(ROTA);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.configuracao-de-processo-seletivo.v1+json',
    );
    req.flush({ chave: 'x' }, { headers: new HttpHeaders({ ETag: '"abc"' }) });
    const resultado = await chamada;
    expect(isApiOk(resultado) && resultado.headers.get('ETag')).toBe('"abc"');
  });

  it('pede a versão informada', async () => {
    const chamada = firstValueFrom(api.lerConfiguracaoDaVersao(ID, 3));
    const req = controller.expectOne(`${ROTA}?versao=3`);
    req.flush({});
    await chamada;
    expect(req.request.params.get('versao')).toBe('3');
  });

  function iniciarEnvio(pedido: PedidoDeRetificacao = PEDIDO) {
    return firstValueFrom(api.retificar(ID, pedido, ETAG, withIdempotencyKey('retificacao-1')));
  }

  it('envia por POST ao endereço das retificações com o tipo de mídia esperado', async () => {
    const chamada = iniciarEnvio();
    const requisicao = controller.expectOne(ROTA_DA_RETIFICACAO);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.headers.get('Accept')).toBe('application/json');
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await chamada;
  });

  it('envia o ETag exatamente como recebido em If-Match', async () => {
    const chamada = iniciarEnvio();
    const requisicao = controller.expectOne(ROTA_DA_RETIFICACAO);
    expect(requisicao.request.headers.get('If-Match')).toBe(ETAG);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await chamada;
  });

  it('usa a chave de idempotência do contexto recebido', async () => {
    const chamada = iniciarEnvio();
    const requisicao = controller.expectOne(ROTA_DA_RETIFICACAO);
    expect(requisicao.request.headers.get('Idempotency-Key')).toBe('retificacao-1');
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await chamada;
  });

  it('transporta o pedido sem acrescentar campos', async () => {
    const chamada = iniciarEnvio();
    const requisicao = controller.expectOne(ROTA_DA_RETIFICACAO);
    expect(requisicao.request.body).toEqual(PEDIDO);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await chamada;
  });

  it.each([undefined, []])('preserva anexos com valor %s', async (anexos) => {
    const pedido = anexos === undefined ? PEDIDO : { ...PEDIDO, anexos };
    const chamada = iniciarEnvio(pedido);
    const requisicao = controller.expectOne(ROTA_DA_RETIFICACAO);
    const corpo = requisicao.request.serializeBody();
    expect(typeof corpo).toBe('string');
    if (typeof corpo === 'string') expect(JSON.parse(corpo)).toEqual(pedido);
    expect(Object.hasOwn(requisicao.request.body, 'anexos')).toBe(anexos !== undefined);
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await chamada;
  });

  it('devolve o ETag da versão criada no sucesso 204', async () => {
    const chamada = iniciarEnvio();
    controller.expectOne(ROTA_DA_RETIFICACAO).flush(null, {
      status: 204,
      statusText: 'No Content',
      headers: new HttpHeaders({ ETag: '"nova"' }),
    });
    const resultado = await chamada;
    expect(resultado.ok && resultado.status).toBe(204);
    expect(resultado.ok && resultado.headers.get('ETag')).toBe('"nova"');
  });

  it('recusa o envio sem ETag', async () => {
    const resultado = await firstValueFrom(
      api.retificar(ID, PEDIDO, '', withIdempotencyKey('chave')),
    );
    controller.expectNone(ROTA_DA_RETIFICACAO);
    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.status).toBe(428);
  });

  it.each([412, 428, 409, 422])('devolve a falha %s e todas as causas', async (status) => {
    const chamada = iniciarEnvio();
    const errors = [
      { field: 'motivo', code: 'invalido', message: 'Informe o motivo.' },
      {
        field: '/etapas/0/inicio',
        code: 'data',
        message: 'Corrija a data.',
        identificadores: [{ lista: 'etapas', identificador: 'etapa-1' }],
      },
    ];
    controller.expectOne(ROTA_DA_RETIFICACAO).flush(
      {
        type: 'about:blank',
        title: 'Retificação recusada',
        status,
        code: 'recusa',
        traceId: '',
        errors,
      },
      { status, statusText: 'Recusado', headers: { 'Content-Type': 'application/problem+json' } },
    );
    const resultado = await chamada;
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.status).toBe(status);
      expect(resultado.problem.errors).toEqual(errors);
    }
  });
});
