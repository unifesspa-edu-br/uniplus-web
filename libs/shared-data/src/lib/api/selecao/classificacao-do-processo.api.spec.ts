import { HttpContext, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ClassificacaoDoProcessoApi } from './classificacao-do-processo.api';
import { SELECAO_BASE_PATH } from './tokens';

describe('opções do dado', () => {
  it.each([
    [
      { codigo: '2026', rotulo: 'ENEM 2026' },
      { codigo: '2025', rotulo: 'ENEM 2025' },
    ],
    [],
  ])('substitui a configuração sem enviar a mínima', async (...opcoes) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      ],
    });
    const api = TestBed.inject(ClassificacaoDoProcessoApi);
    const controller = TestBed.inject(HttpTestingController);
    const corpo = { opcoes, quantidadeMaximaDeEscolhas: 2 };
    const resposta = firstValueFrom(
      api.definirOpcoesDeclaradas('123', 'EDICOES_DO_ENEM', corpo, new HttpContext()),
    );
    const requisicao = controller.expectOne(
      'http://localhost:5000/api/selecao/processos-seletivos/123/dados/EDICOES_DO_ENEM/opcoes',
    );
    expect(requisicao.request.method).toBe('PUT');
    expect(requisicao.request.body).toEqual(corpo);
    expect(requisicao.request.body).not.toHaveProperty('quantidadeMinimaDeEscolhas');
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await resposta;
    controller.verify();
  });
});
