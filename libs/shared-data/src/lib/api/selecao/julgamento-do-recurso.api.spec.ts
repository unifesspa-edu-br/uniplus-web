import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  apiResultInterceptor,
  buildVendorMimeAccept,
  VENDOR_MIME_TOKEN,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FormaDeEntregaDoArquivoCodigo } from './cadastro-aberto.contrato';
import { JulgamentoDoRecursoApi } from './julgamento-do-recurso.api';
import {
  acessoAoArquivoDoRecursoRequest,
  conteudoDoRecursoRequest,
  julgamentoDeRecursoRequest,
  julgamentosDeRecursoRequest,
  pessoasQuePodemReceberORecursoRequest,
} from './julgamento-do-recurso.request';
import { SentidoDoMotivoCodigo } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f', bancaId: 'b' };
const BASE = '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso';
const PROPOSTA = { julgamentoId: 'j', propostaId: 'p' };

describe('leituras do julgamento de recurso', () => {
  it('envia situação, cursor e total na lista', () => {
    const pedido = julgamentosDeRecursoRequest('', LOCAL, 'DECIDIDO', {
      cursor: 'seguinte' as never,
      direction: 'next',
      limit: 20,
    });
    expect(pedido.url).toBe(BASE);
    expect(pedido.params?.toString()).toBe(
      'situacao=DECIDIDO&cursor=seguinte&direction=next&include_total=true',
    );
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)?.resource).toBe('julgamento-de-recurso-da-banca');
  });

  it('omite situação quando não há filtro', () => {
    const pedido = julgamentosDeRecursoRequest('', LOCAL, null, { limit: 20 });
    expect(pedido.params?.toString()).toBe('limit=20&include_total=true');
  });

  it.each([
    [
      pessoasQuePodemReceberORecursoRequest('', LOCAL, 'j'),
      `${BASE}/j/pessoas-que-podem-receber`,
      'pessoa-que-pode-receber-o-recurso',
    ],
    [julgamentoDeRecursoRequest('', LOCAL, 'j'), `${BASE}/j`, 'julgamento-de-recurso-para-a-banca'],
    [
      conteudoDoRecursoRequest('', LOCAL, 'j'),
      `${BASE}/j/conteudo`,
      'conteudo-do-recurso-para-a-banca',
    ],
    [
      acessoAoArquivoDoRecursoRequest('', LOCAL, {
        julgamentoId: 'j',
        arquivoId: 'a',
        forma: FormaDeEntregaDoArquivoCodigo.PARA_VER,
      }),
      `${BASE}/j/arquivos/a/acesso`,
      'acesso-arquivo-do-recurso-da-banca',
    ],
  ])('pede a leitura na rota e no tipo de mídia próprios', (pedido, url, recurso) => {
    expect(pedido.url).toBe(url);
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({ resource: recurso, version: 1 });
  });

  it('informa a forma de acesso ao arquivo', () => {
    const pedido = acessoAoArquivoDoRecursoRequest('', LOCAL, {
      julgamentoId: 'j',
      arquivoId: 'a',
      forma: FormaDeEntregaDoArquivoCodigo.PARA_VER,
    });
    expect(pedido.params?.toString()).toBe('forma=PARA_VER');
  });
});

describe('escritas do julgamento de recurso', () => {
  let http: HttpTestingController;
  let api: JulgamentoDoRecursoApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(JulgamentoDoRecursoApi);
  });
  afterEach(() => http.verify());

  it.each([
    [
      'assuncao',
      'recibo-da-assuncao-do-recurso',
      null,
      (servico: JulgamentoDoRecursoApi) => servico.assumir(LOCAL, 'j', withIdempotencyKey('chave')),
    ],
    [
      'atribuicoes',
      'recibo-da-atribuicao-do-recurso',
      { designacaoId: 'd', atribuicaoVistaId: null, justificativa: 'Motivo' },
      (servico: JulgamentoDoRecursoApi) =>
        servico.atribuir(
          LOCAL,
          'j',
          { designacaoId: 'd', atribuicaoVistaId: null, justificativa: 'Motivo' },
          withIdempotencyKey('chave'),
        ),
    ],
  ])('envia %s com corpo, chave e tipo de mídia', (rota, recurso, corpo, enviar) => {
    enviar(api).subscribe();
    const pedido = http.expectOne(`${BASE}/j/${rota}`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(corpo);
    expect(pedido.request.headers.get('Accept')).toBe(buildVendorMimeAccept(recurso, 1));
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
    pedido.flush({ atribuicaoId: 'a' }, { status: 201, statusText: 'Created' });
  });

  it.each([
    [
      'propostas',
      'recibo-da-proposta-do-julgamento',
      {},
      (servico: JulgamentoDoRecursoApi) => servico.propor(LOCAL, 'j', withIdempotencyKey('chave')),
    ],
    [
      'propostas/p/votos',
      'recibo-do-voto',
      { sentido: SentidoDoMotivoCodigo.FAVORAVEL },
      (servico: JulgamentoDoRecursoApi) =>
        servico.votar(
          LOCAL,
          PROPOSTA,
          { sentido: SentidoDoMotivoCodigo.FAVORAVEL },
          withIdempotencyKey('chave'),
        ),
    ],
    [
      'propostas/p/encerramento',
      'recibo-do-encerramento-da-votacao',
      null,
      (servico: JulgamentoDoRecursoApi) =>
        servico.encerrar(LOCAL, PROPOSTA, withIdempotencyKey('chave')),
    ],
    [
      'propostas/p/devolucao',
      'recibo-da-devolucao-da-proposta',
      { justificativa: 'Motivo' },
      (servico: JulgamentoDoRecursoApi) =>
        servico.devolver(LOCAL, PROPOSTA, { justificativa: 'Motivo' }, withIdempotencyKey('chave')),
    ],
    [
      'decisao',
      'recibo-da-decisao-do-recurso',
      { propostaId: 'p', motivoId: 'm', justificativa: 'Motivo', itensDoEdital: ['3.8'] },
      (servico: JulgamentoDoRecursoApi) =>
        servico.decidir(
          LOCAL,
          'j',
          { propostaId: 'p', motivoId: 'm', justificativa: 'Motivo', itensDoEdital: ['3.8'] },
          withIdempotencyKey('chave'),
        ),
    ],
  ])('envia %s com corpo, chave e tipo de mídia', (rota, recurso, corpo, enviar) => {
    enviar(api).subscribe();
    const pedido = http.expectOne(`${BASE}/j/${rota}`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(corpo);
    expect(pedido.request.headers.get('Accept')).toBe(buildVendorMimeAccept(recurso, 1));
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
    expect(pedido.request.headers.has('If-Match')).toBe(false);
    pedido.flush({ id: 'r' }, { status: 201, statusText: 'Created' });
  });
});
