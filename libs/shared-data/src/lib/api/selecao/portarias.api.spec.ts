import { HttpContext, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PortariasApi } from './portarias.api';
import { portariaRequest, portariasRequest } from './portarias.request';
import { SELECAO_BASE_PATH } from './tokens';

const PORTARIAS = '/api/selecao/processos-seletivos/p/portarias';
const PORTARIA = { processoId: 'p', portariaId: 'x' };

describe('PortariasApi', () => {
  let api: PortariasApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    api = TestBed.inject(PortariasApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lê a lista e o detalhe nas rotas do processo', () => {
    expect(portariasRequest('', 'p').url).toBe(PORTARIAS);
    expect(portariaRequest('', PORTARIA).url).toBe(`${PORTARIAS}/x`);
  });

  it('filtra a lista pela análise', () => {
    expect(portariasRequest('', 'p', 'a').params).toEqual({ analiseId: 'a' });
    expect(portariasRequest('', 'p').params).toBeUndefined();
  });

  it('cadastra a portaria do processo', () => {
    const pedido = { numero: '10/2027', data: '2027-01-04', analises: ['a'] };

    api.cadastrar('p', pedido, new HttpContext()).subscribe();

    const req = http.expectOne(PORTARIAS);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(pedido);
    req.flush({ id: 'x' });
  });

  it('consulta a conta com o CPF só no corpo e uma chave nova a cada consulta', () => {
    api.consultarConta(PORTARIA, '12345678909', new HttpContext()).subscribe();
    api.consultarConta(PORTARIA, '12345678909', new HttpContext()).subscribe();

    const [primeira, segunda] = http.match(`${PORTARIAS}/x/consulta-de-conta`);
    expect(primeira.request.body).toEqual({ cpf: '12345678909' });
    expect(primeira.request.urlWithParams).not.toContain('12345678909');
    expect(primeira.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      segunda.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    primeira.flush({});
    segunda.flush({});
  });

  it('muda o contato na rota da pessoa', () => {
    const pedido = { telefone: '94999990000', email: 'a@exemplo.test' };

    api.alterarContato({ ...PORTARIA, pessoaId: 'z' }, pedido, new HttpContext()).subscribe();

    const req = http.expectOne(`${PORTARIAS}/x/pessoas/z/contato`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(pedido);
    req.flush(null);
  });

  it('pede o acesso ao PDF do termo de uma pessoa', () => {
    api.acessoAoTermo({ ...PORTARIA, pessoaId: 'z' }, new HttpContext()).subscribe();

    const req = http.expectOne(`${PORTARIAS}/x/pessoas/z/termo`);
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('liga outro termo à pessoa', () => {
    const termo = { id: 't', eTag: '"abc"' };

    api.substituirTermo({ ...PORTARIA, pessoaId: 'z' }, termo, new HttpContext()).subscribe();

    const req = http.expectOne(`${PORTARIAS}/x/pessoas/z/termo`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(termo);
    req.flush(null);
  });

  it('retira a pessoa da portaria', () => {
    api.retirarPessoa({ ...PORTARIA, pessoaId: 'z' }, new HttpContext()).subscribe();

    const req = http.expectOne(`${PORTARIAS}/x/pessoas/z`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('pede o endereço do termo e inclui a pessoa', () => {
    const pessoa = {
      cpf: '12345678909',
      telefone: '94999990000',
      email: 'a@exemplo.test',
      termo: null,
    };

    api.iniciarTermo(PORTARIA, 10, new HttpContext()).subscribe();
    api.incluirPessoa(PORTARIA, pessoa, new HttpContext()).subscribe();

    const termo = http.expectOne(`${PORTARIAS}/x/termos`);
    expect(termo.request.body).toEqual({ tamanhoBytes: 10 });
    const inclusao = http.expectOne(`${PORTARIAS}/x/pessoas`);
    expect(inclusao.request.body).toEqual(pessoa);
    termo.flush({});
    inclusao.flush({});
  });
});
