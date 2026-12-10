import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import {
  RascunhosDeProcessosSeletivosApi,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
import { RascunhoAbertoService } from './rascunho-aberto.service';

const documento: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
};
const resposta = () => apiOk(documento, 200, new HttpHeaders({ ETag: '"2"' }));

function preparar() {
  const seguinte = new Subject<ApiResult<DocumentoDaConfiguracao>>();
  const obter = vi.fn().mockReturnValueOnce(of(resposta())).mockReturnValue(seguinte);
  TestBed.configureTestingModule({
    providers: [
      RascunhoAbertoService,
      { provide: RascunhosDeProcessosSeletivosApi, useValue: { obter } },
    ],
  });
  const servico = TestBed.inject(RascunhoAbertoService);
  servico.carregar('exemplo');
  return { servico, seguinte };
}

function recusaDeLeitura(status: number) {
  return apiFailure(
    { type: 'about:blank', title: 'Falha', code: 'falha', traceId: '', status },
    status,
    new HttpHeaders(),
  );
}

it('retorna atualizado e limpa a divergência após releitura bem-sucedida', async () => {
  const { servico, seguinte } = preparar();
  servico.registrarRecusa(412);
  const atualizacao = servico.atualizar('exemplo');
  seguinte.next(resposta());
  seguinte.complete();
  expect(await atualizacao).toBe('atualizado');
  expect(servico.revisaoDivergente()).toBe(false);
});

it.each([0, 500, 503])('retorna falhou e preserva o estado na falha %s', async (status) => {
  const { servico, seguinte } = preparar();
  const anterior = servico.estado();
  const atualizacao = servico.atualizar('exemplo');
  seguinte.next(recusaDeLeitura(status));
  seguinte.complete();
  expect(await atualizacao).toBe('falhou');
  expect(servico.estado()).toBe(anterior);
  expect(servico.revisaoDivergente()).toBe(true);
});

it('retorna cancelado ao trocar de processo durante a releitura', async () => {
  const { servico } = preparar();
  const atualizacao = servico.atualizar('exemplo');
  servico.carregar('outro');
  expect(await atualizacao).toBe('cancelado');
});

it('retorna cancelado quando a leitura é destruída', async () => {
  const { servico } = preparar();
  const atualizacao = servico.atualizar('exemplo');
  TestBed.resetTestingModule();
  expect(await atualizacao).toBe('cancelado');
});
