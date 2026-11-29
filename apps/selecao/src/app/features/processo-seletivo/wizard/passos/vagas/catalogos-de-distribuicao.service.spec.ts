import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CatalogosDeDistribuicao } from './catalogos-de-distribuicao.service';

describe('CatalogosDeDistribuicao', () => {
  let catalogos: CatalogosDeDistribuicao;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        CatalogosDeDistribuicao,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
        { provide: CONFIGURACAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    catalogos = TestBed.inject(CatalogosDeDistribuicao);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('mostra o título da API quando um catálogo falha', () => {
    catalogos.carregar();
    const requisicoes = controller.match(() => true);
    requisicoes[0].flush(
      { type: 'about:blank', title: 'Catálogo indisponível', status: 500, code: 'falha' },
      {
        status: 500,
        statusText: 'Erro',
        headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
      },
    );
    requisicoes.slice(1).forEach((requisicao) => requisicao.flush([]));
    expect(catalogos.erro()).toBe('Catálogo indisponível');
  });

  it('mostra a mensagem padrão quando a resposta não é ProblemDetails', () => {
    catalogos.carregar();
    const requisicoes = controller.match(() => true);
    requisicoes[0].flush(null, { status: 502, statusText: 'Erro' });
    requisicoes.slice(1).forEach((requisicao) => requisicao.flush([]));
    expect(catalogos.erro()).toBe(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
  });
});
