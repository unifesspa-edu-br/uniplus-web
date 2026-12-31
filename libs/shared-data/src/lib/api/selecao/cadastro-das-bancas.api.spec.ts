import { HttpContext, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CadastroDasBancasApi } from './cadastro-das-bancas.api';
import { SELECAO_BASE_PATH } from './tokens';

const DA_FASE = { processoId: 'p', faseId: 'f', etapaId: null, bancaId: 'b' };
const DA_ETAPA = { ...DA_FASE, etapaId: 'e' };
const FASE = '/api/selecao/processos-seletivos/p/fases/f';
const DADOS = { nome: 'Banca da tarde', local: null, periodosDeTrabalho: [] };

const PARAMETROS = {
  duracaoEmMinutos: 30,
  toleranciaDeAtrasoDaPessoaCandidataEmMinutos: 10,
  toleranciaDeAtrasoDaBancaEmMinutos: 0,
  antecedenciaMinimaDeAvisoEmHoras: null,
  discussaoGravada: false,
};

describe('CadastroDasBancasApi', () => {
  let api: CadastroDasBancasApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    api = TestBed.inject(CadastroDasBancasApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('cadastra a banca na análise que o edital declara', () => {
    api.cadastrar(DA_FASE, DADOS, new HttpContext()).subscribe();

    const pedido = http.expectOne(`${FASE}/bancas/b/bancas-cadastradas`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(DADOS);
    pedido.flush({ bancaId: 'nova' });
  });

  it('altera o cadastro sobre a revisão lida, também na banca de etapa', () => {
    api.alterar(DA_ETAPA, DADOS, '"2"', new HttpContext()).subscribe();

    const pedido = http.expectOne(`${FASE}/etapas/e/bancas/b/cadastro`);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.headers.get('If-Match')).toBe('"2"');
    expect(pedido.request.body).toEqual(DADOS);
    pedido.flush(null);
  });

  it('define a duração da entrevista da análise sobre a revisão lida', () => {
    api.definirParametrosDaEntrevista(DA_FASE, PARAMETROS, '"0"', new HttpContext()).subscribe();

    const pedido = http.expectOne(`${FASE}/bancas/b/parametros-da-entrevista`);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.headers.get('If-Match')).toBe('"0"');
    expect(pedido.request.body).toEqual(PARAMETROS);
    pedido.flush(null);
  });

  it('escolhe a lista de conferência da análise sobre a revisão lida', () => {
    api.escolherListaDeConferencia(DA_ETAPA, 'lista', '"0"', new HttpContext()).subscribe();

    const pedido = http.expectOne(`${FASE}/etapas/e/bancas/b/lista-de-conferencia`);
    expect(pedido.request.method).toBe('PUT');
    expect(pedido.request.body).toEqual({ listaDeConferenciaId: 'lista' });
    expect(pedido.request.headers.get('If-Match')).toBe('"0"');
    expect(pedido.request.context.get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'lista-de-conferencia-da-analise',
      version: 1,
    });
  });

  it('encerra a banca sem corpo', () => {
    api.encerrar(DA_FASE, new HttpContext()).subscribe();

    const pedido = http.expectOne(`${FASE}/bancas/b/encerramento`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toBeNull();
    pedido.flush(null);
  });
});
