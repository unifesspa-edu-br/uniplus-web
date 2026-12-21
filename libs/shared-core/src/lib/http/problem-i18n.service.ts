import { HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { isApiFailure, type ApiResult } from './api-result';
import { synthesizeOrParseProblem } from './leitura-do-problema';
import { MENSAGEM_SEM_RESPOSTA } from './mensagem-sem-resposta';
import { CLIENT_PROBLEM_CODES, ProblemDetails } from './problem-details';

export interface ProblemMessage {
  readonly title: string;
}

@Injectable({ providedIn: 'root' })
export class ProblemI18nService {
  mensagemDaFalha(erro: unknown): string {
    if (erro instanceof HttpErrorResponse)
      return this.resolve(synthesizeOrParseProblem(erro)).title;
    if (ehApiFailure(erro)) return this.resolve(erro.problem).title;
    return this.semResposta().title;
  }

  semResposta(): ProblemMessage {
    return { title: MENSAGEM_SEM_RESPOSTA };
  }

  resolve(problem: ProblemDetails): ProblemMessage {
    if (ehFalhaDoCliente(problem)) return this.semResposta();
    return { title: problem.title };
  }
}

export function ehFalhaDoCliente(problem: ProblemDetails): boolean {
  return (
    problem.status === 0 ||
    Object.values(CLIENT_PROBLEM_CODES).some((code) => code === problem.code)
  );
}

export function motivoDaRecusa(problem: ProblemDetails): string {
  if (ehFalhaDoCliente(problem)) return MENSAGEM_SEM_RESPOSTA;
  // O detalhe da API orienta a pessoa, mas falhas do servidor não o expõem. Com causas, o detalhe
  // da raiz repete o da primeira causa, e quem mostra as causas não o repete.
  if (ehFalhaDoServidor(problem.status) || (problem.errors?.length ?? 0) > 0) return problem.title;
  return problem.detail?.trim() || problem.title;
}

export function ehFalhaDoServidor(status: number): boolean {
  return status >= 500;
}

function ehApiFailure(erro: unknown): erro is import('./api-result').ApiFailure {
  return (
    typeof erro === 'object' &&
    erro !== null &&
    'ok' in erro &&
    erro.ok === false &&
    'problem' in erro &&
    ehProblemDetails(erro.problem) &&
    isApiFailure(erro as ApiResult<unknown>)
  );
}

function ehProblemDetails(valor: unknown): valor is ProblemDetails {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'title' in valor &&
    typeof valor.title === 'string' &&
    'status' in valor &&
    typeof valor.status === 'number' &&
    'code' in valor &&
    typeof valor.code === 'string'
  );
}
