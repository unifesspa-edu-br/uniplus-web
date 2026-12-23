import { ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type Observable, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiResult } from '@uniplus/shared-core/http';
import type { FormularioDaConvocacaoDto } from '@uniplus/shared-data/selecao';
import { errorResult, mockProblemDetails, okResult } from '@uniplus/shared-testing';

import { AtualizacaoDoFormulario } from './atualizacao-do-formulario';
import { EnvioDaConvocacao } from './envio-da-convocacao';
import { LeituraDaConvocacao } from './leitura-da-convocacao';

type Resposta = ApiResult<FormularioDaConvocacaoDto>;

const RELIDO = { eTag: '"revisao-2"' } as FormularioDaConvocacaoDto;

function criarCenario() {
  const documentos = { ocupado: signal(false), encerradas: signal(0) };
  const respostas: Subject<Resposta>[] = [];
  const leitura = {
    reler: vi.fn((): Observable<Resposta> => {
      const resposta = new Subject<Resposta>();
      respostas.push(resposta);
      return resposta;
    }),
    adotarInexistencia: vi.fn().mockReturnValue(false),
  };
  return { documentos, respostas, leitura, enviosAceitos: signal(0), adotar: vi.fn() };
}

describe('a atualização do formulário depois de uma mudança no servidor', () => {
  let cenario: ReturnType<typeof criarCenario>;
  let atualizacao: AtualizacaoDoFormulario;
  const erros = { handleError: vi.fn() };

  beforeEach(() => {
    cenario = criarCenario();
    erros.handleError.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: LeituraDaConvocacao, useValue: cenario.leitura },
        { provide: EnvioDaConvocacao, useValue: { envio: signal(cenario.documentos) } },
        { provide: ErrorHandler, useValue: erros },
      ],
    });
    TestBed.runInInjectionContext(() => {
      atualizacao = new AtualizacaoDoFormulario(cenario.enviosAceitos, cenario.adotar);
      atualizacao.acompanhar();
    });
    TestBed.tick();
  });

  const terminarDocumento = (): void => {
    cenario.documentos.encerradas.update((n) => n + 1);
    TestBed.tick();
  };
  const responder = (resposta: Resposta): void => {
    cenario.respostas.at(-1)?.next(resposta);
    TestBed.tick();
  };

  it('ao abrir, não relê nem bloqueia', () => {
    expect(cenario.leitura.reler).not.toHaveBeenCalled();
    expect(atualizacao.bloqueada()).toBe(false);
  });

  it('com documento em andamento, bloqueia e espera o fim para reler', () => {
    cenario.documentos.ocupado.set(true);
    terminarDocumento();

    expect(atualizacao.bloqueada()).toBe(true);
    expect(cenario.leitura.reler).not.toHaveBeenCalled();
  });

  it('terminado o documento, entrega o formulário relido e libera', () => {
    terminarDocumento();
    expect(atualizacao.relendo()).toBe(true);
    expect(atualizacao.bloqueada()).toBe(true);

    responder(okResult(RELIDO));

    expect(cenario.adotar).toHaveBeenCalledExactlyOnceWith(RELIDO);
    expect(atualizacao.relendo()).toBe(false);
    expect(atualizacao.bloqueada()).toBe(false);
  });

  it('depois de um envio aceito, falta reler o envio até o formulário chegar', () => {
    cenario.enviosAceitos.set(1);
    TestBed.tick();
    expect(atualizacao.faltaRelerOEnvio()).toBe(true);

    responder(okResult(RELIDO));

    expect(atualizacao.faltaRelerOEnvio()).toBe(false);
  });

  it('a resposta que chega com outro documento em andamento não vale', () => {
    terminarDocumento();
    cenario.documentos.ocupado.set(true);

    responder(okResult(RELIDO));

    expect(cenario.adotar).not.toHaveBeenCalled();
    expect(atualizacao.bloqueada()).toBe(true);
  });

  it('na recusa, mantém o bloqueio e diz o título dela', () => {
    terminarDocumento();

    responder(errorResult(mockProblemDetails({ status: 503, title: 'Sistema ocupado' })));

    expect(atualizacao.falha()).toBe('Sistema ocupado');
    expect(atualizacao.relendo()).toBe(false);
    expect(atualizacao.bloqueada()).toBe(true);
  });

  it('o formulário que deixou de existir não vira falha de releitura', () => {
    cenario.leitura.adotarInexistencia.mockReturnValue(true);
    terminarDocumento();

    responder(errorResult(mockProblemDetails({ status: 404 })));

    expect(atualizacao.falha()).toBeNull();
    expect(cenario.adotar).not.toHaveBeenCalled();
  });

  it('a resposta ilegível vira falha e o registro não leva a causa', () => {
    cenario.leitura.reler.mockReturnValueOnce(throwError(() => new Error('dado da pessoa')));

    terminarDocumento();

    expect(atualizacao.falha()).not.toBeNull();
    expect(erros.handleError).toHaveBeenCalledExactlyOnceWith(
      new Error('Não foi possível ler de novo o formulário da convocação.'),
    );
  });
});
