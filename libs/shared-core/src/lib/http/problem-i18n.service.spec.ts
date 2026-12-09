import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { apiFailure } from './api-result';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { mockProblemDetails } from './api-result.testing';
import { ehFalhaDoCliente, ProblemI18nService } from './problem-i18n.service';

describe('ProblemI18nService', () => {
  let service: ProblemI18nService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ProblemI18nService);
  });

  it('identifica falhas do cliente sem confundir recusa do servidor', () => {
    expect(ehFalhaDoCliente(mockProblemDetails({ status: 0 }))).toBe(true);
    expect(
      ehFalhaDoCliente(
        mockProblemDetails({ status: 504, code: 'uniplus.client.unexpected_response' }),
      ),
    ).toBe(true);
    expect(ehFalhaDoCliente(mockProblemDetails({ status: 422, code: 'recusa' }))).toBe(false);
  });

  it.each([400, 422, 500, 503])('mostra apenas o título da API no status %s', (status) => {
    const problem = mockProblemDetails({
      status,
      code: 'uniplus.concorrencia.espera_esgotada',
      title: 'Falha ao gravar',
      detail: 'Detalhe da API',
    });
    expect(service.resolve(problem)).toEqual({ title: 'Falha ao gravar' });
  });

  it.each([
    [0, 'uniplus.client.network_error'],
    [502, 'uniplus.client.unexpected_response'],
    [503, 'uniplus.client.unexpected_response'],
    [504, 'uniplus.client.unexpected_response'],
  ])('usa a mensagem padrão sem ProblemDetails no status %s', (status, code) => {
    const problem = mockProblemDetails({ status, code });
    expect(service.resolve(problem)).toEqual(service.semResposta());
    expect(service.semResposta().title).toBe(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
  });
  it.each([400, 422, 500, 503])('lê somente o título do ApiFailure %s', (status) => {
    const problem = mockProblemDetails({
      status,
      title: 'Título da API',
      detail: 'Detalhe privado',
      errors: [{ code: 'recusa', message: 'Causa privada' }],
    });
    expect(service.mensagemDaFalha(apiFailure(problem, status, new HttpHeaders()))).toBe(
      'Título da API',
    );
  });

  it('lê somente o título da resposta HTTP com ProblemDetails', () => {
    const error = new HttpErrorResponse({
      status: 422,
      headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
      error: mockProblemDetails({ title: 'Recusa da API', detail: 'Detalhe privado' }),
    });
    expect(service.mensagemDaFalha(error)).toBe('Recusa da API');
  });

  it.each([0, 502, 503, 504])('usa mensagem padrão para HTTP %s sem ProblemDetails', (status) => {
    expect(service.mensagemDaFalha(new HttpErrorResponse({ status }))).toBe(
      service.semResposta().title,
    );
  });

  it('usa mensagem padrão para erro não HTTP', () => {
    expect(service.mensagemDaFalha(new Error('Detalhe privado'))).toBe(service.semResposta().title);
    expect(service.mensagemDaFalha({ ok: false, problem: {} })).toBe(service.semResposta().title);
  });
});
