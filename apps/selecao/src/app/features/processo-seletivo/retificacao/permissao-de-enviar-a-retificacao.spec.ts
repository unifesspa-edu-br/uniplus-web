import { HttpContext, HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, type Observable } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  apiFailure,
  apiOk,
  CLIENT_PROBLEM_CODES,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  type ApiResult,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  type DocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';

import { PermissaoDeEnviarARetificacao } from './permissao-de-enviar-a-retificacao';

type Resposta = ApiResult<readonly DocumentoAPublicarDto[]>;

function problema(status: number, code = 'uniplus.selecao.recusa'): ProblemDetails {
  return {
    type: 'about:blank',
    title: 'Recusa',
    status,
    code,
    traceId: '',
    detail: 'Detalhe completo.',
  };
}

describe('PermissaoDeEnviarARetificacao', () => {
  const estadoDasPermissoes = signal<'pendente' | 'carregando' | 'carregada' | 'indisponivel'>(
    'carregada',
  );
  const codigos = signal<ReadonlySet<string>>(new Set());
  let respostas: Subject<Resposta>[];
  let listar: ReturnType<typeof vi.fn>;
  let recarregar: ReturnType<typeof vi.fn>;
  let permissao: PermissaoDeEnviarARetificacao;

  beforeEach(() => {
    estadoDasPermissoes.set('carregada');
    codigos.set(new Set([PERMISSAO.selecao.processosPublicar]));
    respostas = [];
    listar = vi.fn<(...argumentos: unknown[]) => Observable<Resposta>>(() => {
      const resposta = new Subject<Resposta>();
      respostas.push(resposta);
      return resposta.asObservable();
    });
    recarregar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        PermissaoDeEnviarARetificacao,
        {
          provide: PermissoesService,
          useValue: {
            estado: estadoDasPermissoes,
            tem: (codigo: string) => codigos().has(codigo),
            recarregar,
          },
        },
        { provide: DocumentosEAtosDoProcessoApi, useValue: { listarDocumentosAPublicar: listar } },
      ],
    });
    permissao = TestBed.inject(PermissaoDeEnviarARetificacao);
  });

  function iniciar(id = 'processo'): void {
    permissao.conferir(id);
    TestBed.tick();
  }

  function recusar(indice: number, falha: ProblemDetails): void {
    respostas[indice].next(apiFailure(falha, falha.status, new HttpHeaders()));
  }

  function aceitar(indice: number): void {
    respostas[indice].next(apiOk([], 200, new HttpHeaders()));
  }

  it('não consulta a API sem o código de publicação', () => {
    codigos.set(new Set());
    iniciar();
    expect(listar).not.toHaveBeenCalled();
    expect(permissao.estado()).toEqual({ estado: 'semPermissao' });
    expect(permissao.podeEnviar()).toBe(false);
  });

  it('aguarda a carga dos códigos antes de decidir', () => {
    estadoDasPermissoes.set('carregando');
    codigos.set(new Set());
    iniciar();
    expect(permissao.estado().estado).toBe('conferindo');
    expect(listar).not.toHaveBeenCalled();
    codigos.set(new Set([PERMISSAO.selecao.processosPublicar]));
    estadoDasPermissoes.set('carregada');
    TestBed.tick();
    expect(listar.mock.calls[0][0]).toBe('processo');
    const contexto = listar.mock.calls[0][2] as HttpContext;
    expect(contexto.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    aceitar(0);
    expect(permissao.podeEnviar()).toBe(true);
  });

  it('permite enviar com resposta 200', () => {
    iniciar();
    aceitar(0);
    expect(permissao.estado()).toEqual({ estado: 'pode' });
    expect(permissao.podeEnviar()).toBe(true);
  });

  it('informa ausência de permissão na unidade para 404', () => {
    iniciar();
    recusar(0, problema(404));
    expect(permissao.estado()).toEqual({ estado: 'semPermissao' });
  });

  it('não confirma a permissão para 404 de fora do Uni+', () => {
    iniciar();
    const falha = problema(404, 'externo.erro');
    recusar(0, falha);
    expect(permissao.estado()).toEqual({ estado: 'naoConfirmado', problema: falha });
  });

  it.each([403, 401, 422])('preserva a recusa completa de status %i', (status) => {
    iniciar();
    const falha = { ...problema(status), pendencias: ['Termo pendente'] };
    recusar(0, falha);
    expect(permissao.estado()).toEqual({ estado: 'impedido', problema: falha });
    expect(permissao.podeEnviar()).toBe(false);
  });

  it.each([0, 500, 503])('não confirma e preserva o problema de status %i', (status) => {
    iniciar();
    const falha = problema(status, status === 0 ? CLIENT_PROBLEM_CODES.NETWORK_ERROR : undefined);
    recusar(0, falha);
    expect(permissao.estado()).toEqual({ estado: 'naoConfirmado', problema: falha });
  });

  it('não confirma uma resposta de erro fora do contrato', () => {
    iniciar();
    const falha = problema(403, CLIENT_PROBLEM_CODES.UNEXPECTED_RESPONSE);
    recusar(0, falha);
    expect(permissao.estado()).toEqual({ estado: 'naoConfirmado', problema: falha });
  });

  it('não confirma uma resposta de sucesso fora do contrato', () => {
    iniciar();
    respostas[0].next(apiOk([], 204, new HttpHeaders()));
    expect(permissao.estado().estado).toBe('naoConfirmado');
  });

  it('repete a última conferência', () => {
    iniciar();
    recusar(0, problema(503));
    permissao.tentarDeNovo();
    TestBed.tick();
    expect(listar).toHaveBeenCalledTimes(2);
    expect(listar.mock.calls[1][0]).toBe('processo');
    aceitar(1);
    expect(permissao.podeEnviar()).toBe(true);
  });

  it('descarta a resposta de processo superado antes e depois da nova consulta', () => {
    iniciar('primeiro');
    permissao.conferir('segundo');
    aceitar(0);
    expect(permissao.estado().estado).toBe('conferindo');
    TestBed.tick();
    recusar(0, problema(403));
    aceitar(1);
    expect(permissao.estado().estado).toBe('pode');
  });

  it('oferece nova tentativa quando os códigos estão indisponíveis', () => {
    estadoDasPermissoes.set('indisponivel');
    iniciar();
    expect(permissao.estado().estado).toBe('naoConfirmado');
    expect(listar).not.toHaveBeenCalled();
    permissao.tentarDeNovo();
    expect(recarregar).toHaveBeenCalledTimes(1);
  });
});
