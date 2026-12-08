import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { Subject, firstValueFrom, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

describe('Resposta antiga da conformidade', () => {
  it.each(['estrutural', 'legal'] as const)(
    'ignora resposta %s após reabrir o mesmo rascunho',
    async (tipo) => {
      const respostas = preparar();
      const resultado = solicitar(tipo, respostas.operacoes);
      respostas.leitura.carregar('id');
      respostas.antiga.next(recusa());
      expect((await resultado).ok).toBe(false);
      verificarSemEfeitos(respostas.leitura, respostas.operacoes);
    },
  );

  it.each(['estrutural', 'legal'] as const)(
    'ignora resposta %s de outro rascunho',
    async (tipo) => {
      const respostas = preparar();
      const resultado = solicitar(tipo, respostas.operacoes);
      respostas.leitura.carregar('outro');
      const falha = recusa();
      respostas.antiga.next(falha);
      expect(await resultado).toMatchObject({ ok: false, problem: falha.problem });
      verificarSemEfeitos(respostas.leitura, respostas.operacoes);
    },
  );

  it.each(['estrutural', 'legal'] as const)(
    'ignora resposta %s quando existe pedido mais recente do mesmo tipo',
    async (tipo) => {
      const respostas = preparar();
      const resultado = solicitar(tipo, respostas.operacoes);
      solicitar(tipo, respostas.operacoes);
      respostas.antiga.next(recusa());
      expect((await resultado).ok).toBe(false);
      verificarSemEfeitos(respostas.leitura, respostas.operacoes);
    },
  );
});

function preparar() {
  const antiga = new Subject<ApiResult<never>>();
  const recente = new Subject<ApiResult<never>>();
  const fila = [antiga, recente];
  TestBed.configureTestingModule({
    providers: [
      RascunhoAbertoService,
      OperacoesDePublicacaoDoRascunho,
      {
        provide: RascunhosDeProcessosSeletivosApi,
        useValue: {
          obter: () => of(apiOk({}, 200, new HttpHeaders({ ETag: '2' }))),
          obterConformidade: () => fila.shift(),
          obterConformidadeLegal: () => fila.shift(),
        },
      },
    ],
  });
  const leitura = TestBed.inject(RascunhoAbertoService);
  leitura.carregar('id');
  return { leitura, operacoes: TestBed.inject(OperacoesDePublicacaoDoRascunho), antiga };
}

function solicitar(tipo: 'estrutural' | 'legal', operacoes: OperacoesDePublicacaoDoRascunho) {
  return tipo === 'estrutural'
    ? firstValueFrom(operacoes.obterConformidade('id'))
    : firstValueFrom(operacoes.obterConformidadeLegal('id'));
}

function recusa() {
  const problema = { type: 'about:blank', title: 'Recusa', code: '', traceId: '', status: 400 };
  return apiFailure(problema, 400, new HttpHeaders({ 'X-Revisao-Do-Rascunho': '1' }));
}

function verificarSemEfeitos(
  leitura: RascunhoAbertoService,
  operacoes: OperacoesDePublicacaoDoRascunho,
) {
  expect(leitura.revisaoDivergente()).toBe(false);
  expect(operacoes.falhaEstrutural()).toBeNull();
  expect(operacoes.falhaLegal()).toBeNull();
}
