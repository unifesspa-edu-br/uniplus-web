import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  VENDOR_MIME_TOKEN,
  apiResultInterceptor,
  buildVendorMimeAccept,
  isApiOk,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN, withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { CadastrosDaBancaApi } from './cadastros-da-banca.api';
import { SituacaoDoCadastroCodigo } from './cadastros-da-banca.contrato';
import {
  cadastrosDaBancaRequest,
  designacoesEmExercicioRequest,
  resumoDosCadastrosDaBancaRequest,
} from './cadastros-da-banca.request';
import { SELECAO_BASE_PATH } from './tokens';

const LOCAL = { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' };
const BANCA = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b';
const SEM_FILTRO = { situacao: null, modalidade: null, chamadaId: null, atribuidaAMim: null };

describe('leituras dos cadastros da banca', () => {
  it('a lista pede a rota da banca, o tipo de conteúdo próprio e o total', () => {
    const pedido = cadastrosDaBancaRequest('', LOCAL, SEM_FILTRO, { limit: 50 });

    expect(pedido.url).toBe(`${BANCA}/avaliacoes`);
    expect(pedido.params?.toString()).toBe('limit=50&include_total=true');
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'cadastro-da-banca',
      version: 1,
    });
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('a lista envia só os filtros escolhidos, com o cursor da navegação', () => {
    const filtro = {
      situacao: SituacaoDoCadastroCodigo.DISPONIVEL,
      modalidade: 'AC',
      chamadaId: 'c',
      atribuidaAMim: true,
    } as const;
    const pedido = cadastrosDaBancaRequest('', LOCAL, filtro, {
      cursor: 'seguinte' as never,
      direction: 'next',
    });

    expect(pedido.params?.toString()).toBe(
      'situacao=DISPONIVEL&modalidade=AC&chamadaId=c&atribuidaAMim=true&cursor=seguinte&direction=next&include_total=true',
    );
  });

  it('o resumo pede a rota e o tipo de conteúdo próprios', () => {
    const pedido = resumoDosCadastrosDaBancaRequest('', LOCAL);

    expect(pedido.url).toBe(`${BANCA}/resumo-das-avaliacoes`);
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)?.resource).toBe('resumo-dos-cadastros-da-banca');
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });

  it('as pessoas em exercício pedem a rota e o tipo de conteúdo próprios', () => {
    const pedido = designacoesEmExercicioRequest('', LOCAL);

    expect(pedido.url).toBe(`${BANCA}/designacoes-em-exercicio`);
    expect(pedido.context?.get(VENDOR_MIME_TOKEN)?.resource).toBe(
      'designacao-em-exercicio-na-banca',
    );
    expect(pedido.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
  });
});

describe('CadastrosDaBancaApi', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('assumir() envia sem corpo, com a chave recebida e o tipo de conteúdo próprio', async () => {
    const api = TestBed.inject(CadastrosDaBancaApi);
    const promessa = firstValueFrom(api.assumir(LOCAL, 'a', withIdempotencyKey('chave')));

    const req = http.expectOne(`${BANCA}/avaliacoes/a/assuncao`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave');
    expect(req.request.headers.get('Accept')).toBe(buildVendorMimeAccept('cadastro-assumido', 1));
    req.flush({}, { status: 201, statusText: 'Created' });

    expect(isApiOk(await promessa)).toBe(true);
  });

  it('buscar() leva o termo e os filtros no corpo, sem nada no endereço e sem chave de envio', async () => {
    const api = TestBed.inject(CadastrosDaBancaApi);
    const filtro = { ...SEM_FILTRO, chamadaId: 'c', atribuidaAMim: true } as const;
    const promessa = firstValueFrom(api.buscar(LOCAL, filtro, 'ibiapina'));

    const req = http.expectOne(`${BANCA}/avaliacoes/busca`);
    expect(req.request.method).toBe('POST');
    expect(req.request.urlWithParams).toBe(`${BANCA}/avaliacoes/busca`);
    expect(req.request.body).toEqual({ ...filtro, termo: 'ibiapina' });
    expect(req.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeNull();
    expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('busca-nos-cadastros-da-banca', 1),
    );
    req.flush({ itens: [], haMais: false });

    expect(isApiOk(await promessa)).toBe(true);
  });

  it('buscar() sem «só os meus» procura em todos os cadastros da banca', () => {
    TestBed.inject(CadastrosDaBancaApi).buscar(LOCAL, SEM_FILTRO, '2027').subscribe();

    const req = http.expectOne(`${BANCA}/avaliacoes/busca`);
    expect(req.request.body).toEqual({ ...SEM_FILTRO, termo: '2027', atribuidaAMim: false });
    req.flush({ itens: [], haMais: false });
  });

  it('revelarCpf() envia sem corpo nem chave de envio, e trata a recusa na própria chamada', async () => {
    const api = TestBed.inject(CadastrosDaBancaApi);
    const promessa = firstValueFrom(api.revelarCpf(LOCAL, 'a'));

    const req = http.expectOne(`${BANCA}/avaliacoes/a/cpf/revelacao`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBeNull();
    expect(req.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('cpf-revelado-pela-banca', 1),
    );
    req.flush({ dadoCodigo: 'CPF', valor: '999.999.999-99' });

    expect(isApiOk(await promessa)).toBe(true);
  });

  it('atribuir() envia o pedido, com a chave recebida e o tipo de conteúdo próprio', async () => {
    const api = TestBed.inject(CadastrosDaBancaApi);
    const pedido = { avaliacaoIds: ['a'], designacaoId: 'd', justificativa: 'Motivo' };
    const promessa = firstValueFrom(api.atribuir(LOCAL, pedido, withIdempotencyKey('chave')));

    const req = http.expectOne(`${BANCA}/atribuicoes`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(pedido);
    expect(req.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave');
    expect(req.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('cadastros-atribuidos', 1),
    );
    req.flush({}, { status: 201, statusText: 'Created' });

    expect(isApiOk(await promessa)).toBe(true);
  });
});
