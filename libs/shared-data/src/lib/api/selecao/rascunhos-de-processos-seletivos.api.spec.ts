import {
  HttpContext,
  HttpHeaders,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { RascunhosDeProcessosSeletivosApi } from './rascunhos-de-processos-seletivos.api';
import { SELECAO_BASE_PATH } from './tokens';
import type { PublicarProcessoSeletivoRequest } from './processos-seletivos.contrato';

const ROTA =
  'http://localhost:5000/api/selecao/rascunhos-de-processos-seletivos/01960000-0000-7000-0000-000000000515';
describe('RascunhosDeProcessosSeletivosApi', () => {
  let api: RascunhosDeProcessosSeletivosApi;
  let controle: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    api = TestBed.inject(RascunhosDeProcessosSeletivosApi);
    controle = TestBed.inject(HttpTestingController);
  });
  afterEach(() => controle.verify());

  it('substituir envia PUT com If-Match e corpo em texto JSON', async () => {
    const texto = '{ "nome": "Exemplo" }';
    const chamada = firstValueFrom(
      api.substituir('01960000-0000-7000-0000-000000000515', texto, '"2"', new HttpContext()),
    );
    const pedido = controle.expectOne(ROTA);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toBe(texto);
    expect(pedido.request.headers.get('If-Match')).toBe('"2"');
    expect(pedido.request.headers.get('Accept')).toBe('application/json');
    expect(pedido.request.headers.get('Content-Type')).toBe('application/json');
    pedido.flush({ diagnosticos: [] });
    await chamada;
  });

  it('substituir não envia Idempotency-Key', async () => {
    const chamada = firstValueFrom(
      api.substituir('01960000-0000-7000-0000-000000000515', '{}', '"2"', new HttpContext()),
    );
    const pedido = controle.expectOne(ROTA);
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(false);
    pedido.flush({ diagnosticos: [] });
    await chamada;
  });

  it('lista com cursor, direção e limite e conserva o cabeçalho Link', async () => {
    const chamada = firstValueFrom(api.listar({ cursor: 'opaco', direction: 'prev', limit: 20 }));
    const pedido = controle.expectOne((requisicao) =>
      requisicao.url.endsWith('/rascunhos-de-processos-seletivos'),
    );
    expect(pedido.request.params.get('cursor')).toBe('opaco');
    expect(pedido.request.params.get('direction')).toBe('prev');
    expect(pedido.request.params.get('limit')).toBeNull();
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.resumo-de-rascunho-de-processo-seletivo.v1+json',
    );
    pedido.flush([], { headers: { Link: '</colecao?cursor=seguinte>; rel="next"' } });
    expect((await chamada).headers.get('Link')).toContain('cursor=seguinte');
  });
  it('envia o limite na primeira página', async () => {
    const chamada = firstValueFrom(api.listar({ limit: 20 }));
    const pedido = controle.expectOne((requisicao) =>
      requisicao.url.endsWith('/rascunhos-de-processos-seletivos'),
    );
    expect(pedido.request.params.get('limit')).toBe('20');
    pedido.flush([]);
    expect((await chamada).ok).toBe(true);
  });

  it('lê o documento e conserva o ETag', async () => {
    const chamada = firstValueFrom(api.obter('01960000-0000-7000-0000-000000000515'));
    const pedido = controle.expectOne(ROTA);
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.rascunho-de-processo-seletivo.v1+json',
    );
    pedido.flush(
      { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 },
      { headers: new HttpHeaders({ ETag: '"1"' }) },
    );
    expect((await chamada).headers.get('ETag')).toBe('"1"');
  });
  it('lê a conformidade e conserva a revisão', async () => {
    const chamada = firstValueFrom(api.obterConformidade('01960000-0000-7000-0000-000000000515'));
    const pedido = controle.expectOne(`${ROTA}/conformidade`);
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.conformidade-processo-seletivo.v1+json',
    );
    pedido.flush(
      { processoSeletivoId: '01960000-0000-7000-0000-000000000515', itens: [], avisos: [] },
      { headers: { 'X-Revisao-Do-Rascunho': '1' } },
    );
    expect((await chamada).headers.get('X-Revisao-Do-Rascunho')).toBe('1');
  });
  it('lê a conformidade legal com data e revisão', async () => {
    const chamada = firstValueFrom(
      api.obterConformidadeLegal('01960000-0000-7000-0000-000000000515', '2027-03-01'),
    );
    const pedido = controle.expectOne(`${ROTA}/conformidade-legal?dataReferencia=2027-03-01`);
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.conformidade-legal-processo-seletivo.v1+json',
    );
    pedido.flush(
      {
        processoSeletivoId: '01960000-0000-7000-0000-000000000515',
        dataReferencia: '2027-03-01',
        regras: [],
        avisos: [],
      },
      { headers: { 'X-Revisao-Do-Rascunho': '1' } },
    );
    expect((await chamada).headers.get('X-Revisao-Do-Rascunho')).toBe('1');
  });
  it('exclui com a revisão e sem chave ou corpo', async () => {
    const chamada = firstValueFrom(
      api.excluir('01960000-0000-7000-0000-000000000515', '"1"', new HttpContext()),
    );
    const pedido = controle.expectOne(ROTA);
    expect(pedido.request.method).toBe('DELETE');
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.headers.has('Idempotency-Key')).toBe(false);
    expect(pedido.request.body).toBeNull();
    pedido.flush(null, { status: 204, statusText: 'No Content' });
    expect((await chamada).status).toBe(204);
  });

  it('publica com precondição e chave de idempotência', async () => {
    const corpo: PublicarProcessoSeletivoRequest = {
      numero: '001/2027',
      periodoInscricaoInicio: null,
      periodoInscricaoFim: null,
      documentoEditalId: '01960000-0000-7000-0000-000000000518',
      ato: {
        orgao: 'Reitoria',
        serie: '1',
        ano: 2027,
        dataDoAto: '2027-01-15',
        assinante: 'Reitoria',
        tipoAtoCodigo: 'PORTARIA',
      },
    };
    const chamada = firstValueFrom(
      api.publicar(
        '01960000-0000-7000-0000-000000000515',
        corpo,
        '"1"',
        withIdempotencyKey('chave'),
      ),
    );
    const pedido = controle.expectOne(`${ROTA}/publicacao`);
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
    expect(pedido.request.body).toEqual(corpo);
    pedido.flush(
      { id: '01960000-0000-7000-0000-000000000515' },
      { status: 201, statusText: 'Created' },
    );
    expect((await chamada).ok).toBe(true);
  });
});
